const _ = require("lodash");
const { createPermissions, getAfterLifePermissions, getDefaultPermissions, getTownSquarePermissions } = require("./channelPermissions");
const { findSettings, updateUser, findAdminSettings } = require("../werewolf_db");
const { characters, getCards, getCurrentCharacters } = require("./characterHelpers/characterUtil");
const { ChannelType } = require("discord.js");
const { getRole, roleNames } = require("./rolesHelpers");
const { showAllPowerUpMessages } = require("./commandHelpers");
const { buildSettingsView } = require("./botMessages/settings");

const channelNames = {
  THE_TOWN: "the-town",
  TOWN_SQUARE: "town-square",
  WEREWOLVES: "werewolves",
  SEER: "seer",
  BODYGUARD: "bodyguard",
  AFTER_LIFE: "after-life",
  MASON: "mason",
  WITCH: "witch",
  VAMPIRES: "vampires",
  OUT_CASTS: "grannys-house",
  MONARCH: "monarch",
  LOVERS: "cupid-couple",
  SERIAL_KILLER: "serial-killer",
  LITTLE_GIRL: "the-little-girl",
};

const setupChannelNames = {
  HOW_TO_PLAY: "how-to-play",
  PLAYER_ROLES: "player-roles",
  COMMANDS: "commands",
  GAME_INSTRUCTIONS: "game-instructions",
  SETTINGS: "settings",
  ADMIN_SETTINGS: "admin-settings",
}

async function sendStartMessages(interaction, users) {
  const channels = await interaction.guild.channels.fetch();
  const organizedChannels = organizeChannels(channels);

  const werewolves = [];
  const masons = [];
  const bodyguards = [];
  const grannies = [];
  const monarchs = [];
  const serialKillers = [];

  _.forEach(users, (user) => {
    switch (user.info.character) {
      case characters.WEREWOLF:
        werewolves.push(user);
        break;
      case characters.MASON:
        masons.push(user);
        break;
      case characters.BODYGUARD:
        bodyguards.push(user);
        break;
      case characters.GROUCHY_GRANNY:
        grannies.push(user);
        break;
      case characters.MONARCH:
        monarchs.push(user);
        break;
      case characters.SERIAL_KILLER:
        serialKillers.push(user);
        break;
    }
  });

  const characterCount = new Map();

  _.forEach(users, (user) => {
    let currentCount = characterCount.get(user.info.character);

    if (currentCount) {
      characterCount.set(user.info.character, currentCount + 1);
    } else {
      characterCount.set(user.info.character, 1);
    }
  });

  const adminSettings = await findAdminSettings(interaction.guild.id)
  const settings = await findSettings(interaction.guild.id)

  await organizedChannels.townSquare.send(townSquareStart);
  const townSquarePlayerMessage =  await organizedChannels.townSquare.send(`## Possible characters in game:\n${(await possibleCharactersInGameCap(interaction)).join(", ")}`)
  await townSquarePlayerMessage.pin()
  const townSquarePowerUpMessage = await organizedChannels.townSquare.send(`## Possible Power-ups in game:\n${adminSettings.powers.join(", ")}`)
  await townSquarePowerUpMessage.pin()
  const settingsMessage = await organizedChannels.townSquare.send(buildSettingsView(settings))
  await settingsMessage.pin()

  if (settings.mayor_election) {
    await organizedChannels.townSquare.send(
      `## 🎩 Mayor Election\nTonight players will vote for a Mayor using \`/vote\` here in town-square. Votes are secret and will not be revealed. The winner is announced tomorrow, is protected from the werewolves' attack that first night, and will have a vote worth 2 in every hanging vote from then on.`
    );
  }

  if (settings.anonymous_voting) {
    await organizedChannels.townSquare.send(
      `## 🕵️ Anonymous Voting\nHanging votes are anonymous. Use \`/vote\` to vote, but only the total number of votes cast will be shown — who voted and who they voted for will stay hidden.`
    );
  }

  await organizedChannels?.werewolves?.send(
    `${werewolfStart}\nWerewolves:\n${werewolves}`
  );
  
  if (!_.isEmpty(organizedChannels?.seerChannels)) {
    for (const channel of organizedChannels.seerChannels) {
      await channel.send(`${seerStart}`);
    }
  }

  if (!_.isEmpty(organizedChannels?.serialKillerChannels)) {
    for (const channel of organizedChannels.serialKillerChannels) {
      await channel.send(serialKillerStart);
    }
  }

  if (!_.isEmpty(organizedChannels?.littleGirlChannels)) {
    for (const channel of organizedChannels.littleGirlChannels) {
      await channel.send(littleGirlStart);
    }
  }

  const afterLifeMessage = await organizedChannels.afterLife.send(
    `${afterLifeStart}\n${showUsersCharacter(users)}`
  );
  afterLifeMessage.pin()
  await organizedChannels?.mason?.send(`${masonStart}\nMasons:\n${masons}`);
  await organizedChannels?.bodyguard?.send(`${bodyguardStart}\nBodyguards:\n${bodyguards}`);
  await organizedChannels?.witch?.send(witchStart);
  await organizedChannels?.vampires?.send(vampireStart);
  await organizedChannels?.outCasts?.send(`${outCastStart}\nGrannies:\n${grannies}`);
  await organizedChannels?.monarch?.send(`${monarchStart}\nMonarchs:\n${monarchs}`);
}

function showUsersCharacter(users) {
  let message = "";

  _.orderBy(users, ['info.character'], ['asc'] ).forEach((user) => {
    let character = user.info.character;
    let wasTold = "";
    if (user.info.is_cub) {
      character = characters.CUB;
    } else if (user.info.is_vampire) {
      character = `vampire ${characters.VAMPIRE}`;
    }
    if (character !== user.info.assigned_identity && !user.info.is_vampire) {
      wasTold = `I told them they were a ${user.info.assigned_identity}`
    }
    message += `${user} is a ${character}. ${wasTold}\n`;
    for (const powerKey in user.info?.power_ups) {
      if (user.info.power_ups[powerKey]) {
        message += `${powerKey}: ${user.info.power_ups[powerKey]}\n`
      }
    }
  });
  return message;
}

function organizeChannels(channels) {
  const channelObject = {seerChannels: [], serialKillerChannels: [], littleGirlChannels: []};
  channels.forEach((channel) => {
    if (!channel) return;
    switch (channel.name) {
      case channelNames.TOWN_SQUARE:
        channelObject.townSquare = channel;
        break;
      case channelNames.WEREWOLVES:
        channelObject.werewolves = channel;
        break;
      case channelNames.AFTER_LIFE:
        channelObject.afterLife = channel;
        break;
      case channelNames.MASON:
        channelObject.mason = channel;
        break;
      case channelNames.BODYGUARD:
        channelObject.bodyguard = channel;
        break;
      case channelNames.WITCH:
        channelObject.witch = channel;
        break;
      case channelNames.VAMPIRES:
        channelObject.vampires = channel;
        break;
      case channelNames.OUT_CASTS:
        channelObject.outCasts = channel;
        break;
      case channelNames.MONARCH:
        channelObject.monarch = channel;
        break;
    }
    if (channel.name.includes(channelNames.SEER)) {
      channelObject.seerChannels.push(channel)
    }
    if (channel.name.includes(channelNames.SERIAL_KILLER)) {
      channelObject.serialKillerChannels.push(channel)
    }
    if (channel.name.includes(channelNames.LITTLE_GIRL)) {
      channelObject.littleGirlChannels.push(channel)
    }
  });
  return channelObject;
}

async function createSerialKillerChannel(interaction, member) {
  const channels = await interaction.guild.channels.fetch();
  const guildSettings = await findSettings(interaction.guild.id);
  const aliveRole = await getRole(interaction, roleNames.ALIVE);
  const deadRole = await getRole(interaction, roleNames.DEAD);
  const category = channels.find((c) => c?.name === channelNames.THE_TOWN);
  const defaultPermissions = getDefaultPermissions(interaction, aliveRole, deadRole);
  const userPermissions = createPermissions(
    [{ id: member.id, info: { character: characters.SERIAL_KILLER } }],
    [characters.SERIAL_KILLER],
    guildSettings
  );
  const channelName = `${member.user.username.substring(0, 50)}-the-serial-killer`;
  return await createChannel(interaction, channelName, [...defaultPermissions, ...userPermissions], category);
}

async function addLoversInChannel(interaction, usersInLove) {
  const channels = await interaction.guild.channels.fetch();
  const guildSettings = await findSettings(interaction.guild.id);
  const aliveRole = await getRole(interaction, roleNames.ALIVE);
  const deadRole = await getRole(interaction, roleNames.DEAD);

  const charactersForPermissions = []
  const usersForPermissions = _.map(usersInLove, (user) => {
    charactersForPermissions.push(user.character)
    return {
      id: user.user_id,
      info: {
        character: user.character,
      },
    }
  })

  const category = channels.find((c) => c?.name === channelNames.THE_TOWN)

  const defaultPermissions = getDefaultPermissions(interaction, aliveRole, deadRole);
  const userPermissions = createPermissions(usersForPermissions, charactersForPermissions, guildSettings)

  const permissions = [...defaultPermissions, ...userPermissions]
  const { v4: uuid } = await import("uuid");
  const channelName = `${channelNames.LOVERS}-${uuid()}`
  return await createChannel(interaction, channelName, permissions, category)
}

function flatOrganizedChannels(organizedChannels) {
  const [arrayChannels, singleChannels] = _.partition(organizedChannels, (c) => _.isArray(c))
  return [...singleChannels, ..._.flatten(arrayChannels)]
}

async function removeChannelPermissions(interaction, user) {
  const channels = await interaction.guild.channels.fetch();
  const organizedChannels = organizeChannels(channels);
  await Promise.all(
    _.map(flatOrganizedChannels(organizedChannels), async (channel) => {
      if (channel.name !== channelNames.AFTER_LIFE) {
        await channel.permissionOverwrites.edit(user, {
          SendMessages: false,
          CreatePrivateThreads: false,
          CreatePublicThreads: false,
          SendMessagesInThreads: false,
          ViewChannel: true,
        });
      }
    })
  );
}

async function giveChannelPermissions({
  interaction,
  user,
  character,
  message,
  joiningDbUser,
}) {
  const channels = await interaction.guild.channels.fetch();
  const organizedChannels = organizeChannels(channels);
  const guildSettings = await findSettings(interaction.guild.id);
  let channel;

  if (!user) {
    console.warn(`giveChannelPermissions: no member found for character ${character}, skipping permission edit.`);
    return organizedChannels;
  }

  switch (character) {
    case characters.WEREWOLF:
      channel = organizedChannels.werewolves;
      break;
    case characters.WITCH:
      channel = organizedChannels.witch;
      break;
    case characters.BODYGUARD:
      channel = organizedChannels.bodyguard;
      break;
    case characters.MASON:
      channel = organizedChannels.mason;
      break;
    case characters.VAMPIRE:
      channel = organizedChannels.vampires;
      break;
    case characters.SEER:
    case characters.FOOL:
    case characters.LITTLE_GIRL:
      channel = channels.get(joiningDbUser.channel_id.toString());
      await updateUser(user.id, interaction.guild.id, {
        channel_id: channel.id,
      })
      break;
    case characters.VILLAGER:
      channel = organizedChannels.townSquare;
      break;
    case characters.GROUCHY_GRANNY:
      channel = organizedChannels.outCasts;
      break;
    case characters.MONARCH:
      channel = organizedChannels.monarch;
      break;
    case characters.SERIAL_KILLER:
      channel = channels.get(joiningDbUser.channel_id.toString());
      if (!channel) {
        channel = await createSerialKillerChannel(interaction, user);
        await updateUser(user.id, interaction.guild.id, { channel_id: channel.id });
      }
      break;
  }

  if (!channel) {
    return organizedChannels;
  }

  await channel.permissionOverwrites.edit(user, {
    SendMessages: true,
    ViewChannel: true,
    AddReactions: guildSettings.allow_reactions,
  });

  if (message) {
    await channel?.send(message);
  }
  return organizedChannels;
}

async function createChannel(interaction, name, permissionOverwrites, parent) {
  return await interaction.guild.channels.create({
    name,
    parent,
    type: ChannelType.GuildText,
    permissionOverwrites,
  });
}

async function createCategory(interaction, category) {
  return await interaction.guild.channels.create({
    type: ChannelType.GuildCategory,
    ...category
  });
}

function onDmChannel(interaction) {
  return interaction.channel.type == "DM";
}

async function joinMasons({
  interaction,
  targetUser,
  player,
  playerMember,
  roleName,
}) {
  if (targetUser.character === characters.MASON && !player.on_mason_channel) {
    if (!playerMember) {
      console.warn(`joinMasons: no member found for player ${player.user_id}, skipping.`);
      return;
    }
    await giveChannelPermissions({
      interaction,
      user: playerMember,
      character: characters.MASON,
      message: `The ${roleName} ${playerMember} has joined!`,
    });
    await updateUser(player.user_id, interaction.guild.id, {
      on_mason_channel: true,
    });
  }
}

function getRandomBotGif() {
  return _.sample(botGifs);
}

function getRandomSadBotGif() {
  return _.sample(sadBotGifs)
}

async function removeAllGameChannels(channels) {
  await Promise.all(
    channels.map(async (channel) => {
      if (!channel) return;
      switch (channel.name) {
        case channelNames.TOWN_SQUARE:
        case channelNames.WEREWOLVES:
        case channelNames.MASON:
        case channelNames.AFTER_LIFE:
        case channelNames.THE_TOWN:
        case channelNames.BODYGUARD:
        case channelNames.WITCH:
        case channelNames.VAMPIRES:
        case channelNames.OUT_CASTS:
        case channelNames.MONARCH:
          await channel.delete();
          break;
      }
      if (channel.name.includes(channelNames.SEER)) {
        await channel.delete();
      }
      if (channel.name.includes(channelNames.SERIAL_KILLER)) {
        await channel.delete();
      }
      if (channel.name.includes(channelNames.LOVERS)) {
        await channel.delete();
      }
      if (channel.name.includes(channelNames.LITTLE_GIRL)) {
        await channel.delete();
      }
    })
  );
}

async function createChannels(interaction, users) {
  const currentChannels = await interaction.guild.channels.fetch();
  await removeAllGameChannels(currentChannels);

  const aliveRole = await getRole(interaction, roleNames.ALIVE);
  const deadRole = await getRole(interaction, roleNames.DEAD);
  const guildSettings = await findSettings(interaction.guild.id);

  const defaultPermissions = getDefaultPermissions(interaction, aliveRole, deadRole);
  const townSquarePermissions = getTownSquarePermissions(interaction, aliveRole, deadRole, guildSettings);
  const afterLifePermissions = getAfterLifePermissions(interaction, aliveRole, deadRole);

  const allUserCharacters = _.map(users, (u) => u.info.character)
  const seerOrFoolUsers = _.filter(users, (u) => u.info.character === characters.SEER || u.info.character === characters.FOOL)
  const littleGirlUsers = _.filter(users, (u) => u.info.character === characters.LITTLE_GIRL)

  const allChannelsData = [
    {
      channelName: channelNames.TOWN_SQUARE,
      permissions: townSquarePermissions,
      defaultChannel: true,
    },
    {
      channelName: channelNames.AFTER_LIFE,
      permissions: afterLifePermissions,
      defaultChannel: true,
    },
    {
      channelName: channelNames.WEREWOLVES,
      characterNames: [characters.WEREWOLF],
      defaultChannel: true,
    },
    {
      channelName: channelNames.MASON,
      characterNames: [characters.MASON],
    },
    {
      channelName: channelNames.BODYGUARD,
      characterNames: [characters.BODYGUARD],
    },
    {
      channelName: channelNames.WITCH,
      characterNames: [characters.WITCH],
    },
    {
      channelName: channelNames.VAMPIRES,
      characterNames: [characters.VAMPIRE],
    },
    {
      channelName: channelNames.OUT_CASTS,
      characterNames: [characters.GROUCHY_GRANNY],
    },
    {
      channelName: channelNames.MONARCH,
      characterNames: [characters.MONARCH],
    },
  ];

  const serialKillerUsers = _.filter(users, (u) => u.info.character === characters.SERIAL_KILLER);
  serialKillerUsers.forEach((user) => {
    const userName = user.nickname || user.username
    allChannelsData.push({
      channelName: `${userName.substring(0, 35)}-the-serial-killer`,
      singlePermission: true,
      characterNames: [characters.SERIAL_KILLER],
      player: user,
    });
  });

  seerOrFoolUsers.forEach((user) => {
    const userName = user.nickname || user.username
    allChannelsData.push({
      channelName: `${userName.substring(0, 35)}-the-seer`,
      singlePermission: true,
      characterNames: [user.info.character],
      player: user,
    })
  })

  littleGirlUsers.forEach((user) => {
    const userName = user.nickname || user.username
    allChannelsData.push({
      channelName: `${userName.substring(0, 35)}-the-little-girl`,
      singlePermission: true,
      characterNames: [characters.LITTLE_GIRL],
      player: user,
    })
  })

  const createChannelsData = _.filter(allChannelsData, (data) => {
    if (data.defaultChannel) {
      return true
    }
    if (data?.singlePermission) {
      return true
    }
    if (!_.isEmpty(_.intersection(data.characterNames, allUserCharacters))) {
      return true
    }
    return false
  })

  const category = await createCategory(interaction, { name: channelNames.THE_TOWN });

  for (const channelData of createChannelsData) {
    let permissions = channelData.permissions;
    if (!permissions) {
      permissions = defaultPermissions
    }
    const channelUsers = channelData.singlePermission ? [channelData.player] : users

    if (!_.isEmpty(channelData.characterNames)) {
      const characterPermissions = createPermissions(channelUsers, channelData.characterNames, guildSettings)
      permissions = permissions.concat(characterPermissions)
    }
    const channel = await createChannel(
      interaction,
      channelData.channelName,
      permissions,
      category
    );
    if (channelData.singlePermission) {
      await updateUser(channelData.player.id, interaction.guild.id, {
        channel_id: channel.id,
      })
    }
  }
}

async function possibleCharactersInGame(interaction) {
  const { currentCharacters } = await getCurrentCharacters(interaction.guild.id)
  const { wolfCards, villagerCards, otherCards } = getCards(currentCharacters);
  const vampireName = `Vampire ${_.capitalize(characters.VAMPIRE)}`
  const soloCards = _.map(otherCards, (name) => name === characters.VAMPIRE ? vampireName : name)
  return [...wolfCards, ...villagerCards, ...soloCards];
}

async function possibleCharactersInGameCap(interaction) {
  const possibleCharacters = await possibleCharactersInGame(interaction);
  return _.map(possibleCharacters, _.capitalize);
}

module.exports = {
  createChannel,
  createCategory,
  sendStartMessages,
  organizeChannels,
  giveChannelPermissions,
  removeChannelPermissions,
  onDmChannel,
  getRandomBotGif,
  getRandomSadBotGif,
  addLoversInChannel,
  joinMasons,
  createChannels,
  removeAllGameChannels,
  flatOrganizedChannels,
  possibleCharactersInGame,
  channelNames,
  setupChannelNames,
};

const townSquareStart =
  "Welcome to the town-square! Here you will vote for who you think the werewolves are.";

const werewolfStart =
  "Welcome to the werewolf channel! Talk to your fellow werewolves and mark your next target with the `/kill` command at night to eat the villagers. Each werewolf can mark their own target. If the werewolf targets do not match, the werewolf bot will choose the villager to be eaten.";

const seerStart =
  "Welcome to the seer channel! At night use the command `/investigate` to pick a player to find out if they are a werewolf or villager. Oh, and there is a chance you could be a fool... but we are all counting on you!";

const afterLifeStart =
  "You are dead... There's not much to do except talk to other dead players and watch the game.";

const masonStart =
  "You are the masons. You can't tell anyone! This is a secretive group. If the bodyguard protects one of you, then he/she will join! You are on the villager's side and you know everyone in this group is not a werewolf.";

const bodyguardStart =
  "You are a bodyguard who protects this town! Use the `/guard` command to guard people at night. If you guard a player that the werewolves attack, you will save them and they will not die. You can guard yourself, but you can't guard someone twice in a row.";

const witchStart =
  "You are a witch! You help the werewolves by cursing villagers with the `/curse` command. If you are hanged, shot, or murdered by the serial killer, then all the villagers who have the curse will die.";

const vampireStart =
  "You are a vampire! Use the `/vampire_bite` command to turn villagers into vampires. **Vampire king's first bite might transform a player into a vampire depending on the settings.** After that, it takes two bites for them to transform. Watch out for werewolves! They will kill you if you try to bite them or get in the way of their prey. Depending on the settings, this might not apply to the vampire king.";

const outCastStart =
  "Welcome to the Grouchy Granny's House. This is where players will be kicked to when they are muted.";

const monarchStart =
  `You are a monarch! Use the \`/bestow_power <target_user> <power>\` command to give away power. You will not be able to give power to yourself. You can only give out a power once and cannot give power twice to the same player.\nAll powers that can be used with the messages that will be told to the player who gets the power\n${showAllPowerUpMessages()}`

const serialKillerStart =
  `Welcome to the serial killer's lair. Your goal is simple — be the last one standing. Each night, use \`/kill\` in this channel to eliminate a target. The werewolves cannot harm you, but a bodyguard can block your attack. The town will never know it was you.`

const littleGirlStart =
  "Welcome to your private channel! Every whisper sent between players will echo in here, but you won't be told who sent it or who received it. Use what you overhear to help the villagers, but keep it to yourself!";

const botGifs = [
  "https://tenor.com/bgdxA.gif",
  "https://tenor.com/butD6.gif",
  "https://tenor.com/bnYU9.gif",
  "https://tenor.com/bdCga.gif",
  "https://tenor.com/bnYVe.gif",
  "https://tenor.com/VNmQ.gif",
  "https://tenor.com/OjmN.gif",
  "https://tenor.com/bm86m.gif",
  "https://tenor.com/bNV6d.gif",
  "https://tenor.com/bEteI.gif",
  "https://tenor.com/bkDNh.gif",
  "https://tenor.com/bEtei.gif",
  "https://tenor.com/yyj8.gif",
  "https://tenor.com/bj0ti.gif",
  "https://tenor.com/uQ6W.gif",
  "https://tenor.com/ZyKH.gif",
  "https://tenor.com/v9FS.gif",
];

const sadBotGifs = [
  "https://tenor.com/bPbAdDLZp7M.gif",
  "https://tenor.com/cz4H40xkazO.gif",
  "https://tenor.com/i7UZjb1R5AD.gif",
  "https://tenor.com/yyj8.gif",
  "https://tenor.com/uQ6W.gif",
  "https://tenor.com/boeLV.gif",
  "https://tenor.com/ZzpY.gif",
  "https://tenor.com/YATt.gif",
]
