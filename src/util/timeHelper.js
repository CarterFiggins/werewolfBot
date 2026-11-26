require("dotenv").config();
const _ = require("lodash");
const schedule = require("node-schedule");
const { organizeChannels } = require("./channelHelpers");
const { getRole, roleNames } = require("./rolesHelpers");
const {
  findGame,
  updateGame,
  findSettings,
  resetUserWhisperCount,
  findManyUsers,
} = require("../werewolf_db");
const { vampiresAttack } = require("./characterHelpers/vampireHelpers");
const { parseSettingTime } = require("./checkTime");
const { endGuildJobs } = require("./schedulHelper");
const { copyCharacters } = require("./characterHelpers/doppelgangerHelper");
const { starveUser } = require("./characterHelpers/bakerHelper");
const { checkGame } = require("./endGameHelper");
const { botShoots } = require("./deathHelper");
const { guardPlayers, sendSuccessfulGuardMessage } = require("./characterHelpers/bodyguardHelper");
const {
  cursePlayers,
} = require("./characterHelpers/witchHelper");
const { killPlayers, getKillTargetedUsers, getWerewolfLoveProtectedIds, sendSmokeBombedKillMessage } = require("./characterHelpers/werewolfHelper");
const { returnMutedPlayers, mutePlayers } = require("./characterHelpers/grouchyGranny");
const { investigatePlayers } = require("./characterHelpers/seerHelper");
const { votingDeathMessage } = require("./botMessages/deathMessages");
const { markChaosTarget, getChaosWinIds } = require("./characterHelpers/chaosDemonHelpers");
const { givePower } = require("./characterHelpers/monarchHelper");
const { characters } = require("./commandHelpers");
const { handleHangingVotes, getAllVotersMessage } = require("./voteHelpers");
const { removeStunnedUsers } = require("./powerUp/stunHelper");
const { getSmokeBombedIds, removeSmokeBombs, activateArmedSmokeBombs } = require("./powerUp/smokeBombHelper");
const { removeBlackmails } = require("./powerUp/blackmailHelper");
const { shootCupidsArrows, sendLoveProtectedMessage } = require("./characterHelpers/cupidHelper");
const { electMayor } = require("./mayorHelper");
const { executeSerialKillerKill, getAliveSerialKillerIds } = require("./characterHelpers/serialKillerHelper");
const { clearPicksOnDeadPlayers } = require("./nightPicksHelper");
const { getRandomGif } = require("./botMessages/randomGif");
const { buildAlivePlayersMessage } = require("./userHelpers");
const { fetchMember, fetchMembers } = require("./discordHelpers");

async function timeScheduling(interaction) {
  await endGuildJobs(interaction);
  const game = await findGame(interaction.guild.id);
  if (!game) {
    await interaction.reply({
      content: "No game to schedule",
      ephemeral: true,
    });
    return;
  }

  const settings = await findSettings(interaction.guild.id);

  if (!settings) {
    await interaction.reply({
      content: "run server setup",
      ephemeral: true,
    });
    return;
  }

  const day = parseSettingTime(settings.day_time);
  const night = parseSettingTime(settings.night_time);
  const { minute: warningMinute, hour: warningHour } = warningTime(night.hour, night.minute - 30)
  const { minute: killReminderMinute, hour: killReminderHour } = warningTime(night.hour, night.minute + 30)

  const nightRule = createScheduleRule(night.hour, night.minute) 
  const dayRule = createScheduleRule(day.hour, day.minute) 
  const voteWarningRule = createScheduleRule(warningHour, warningMinute) 
  const killReminderRule = createScheduleRule(killReminderHour, killReminderMinute) 

  console.log(`creating ${interaction.guild.id}-night`);
  schedule.scheduleJob(`${interaction.guild.id}-night`, nightRule, () =>
    nightTimeJob(interaction)
  );
  console.log(`creating ${interaction.guild.id}-day`);
  schedule.scheduleJob(`${interaction.guild.id}-day`, dayRule, () =>
    dayTimeJob(interaction)
  );
  console.log(`creating ${interaction.guild.id}-voting-warning`);
  schedule.scheduleJob(`${interaction.guild.id}-voting-warning`, voteWarningRule, () =>
    nightTimeWarning(interaction)
  );
  console.log(`creating ${interaction.guild.id}-kill-reminder`);
  schedule.scheduleJob(`${interaction.guild.id}-kill-reminder`, killReminderRule, () =>
    killReminder(interaction)
  );
  return true;
}

async function killReminder(interaction) {
  const guildId = interaction.guild.id;
  const cursorWerewolves = await findManyUsers({
    guild_id: guildId,
    is_dead: false,
    character: characters.WEREWOLF,
  });
  const werewolves = await cursorWerewolves.toArray();
  if (_.isEmpty(werewolves)) {
    return;
  }

  const noTargetSelected = _.every(werewolves, (wolf) => _.isEmpty(wolf.kill_targeted_user_ids))
  const hasDoubleTargetSelected = _.some(werewolves, (wolf) => wolf.kill_targeted_user_ids?.length >= 2)

  const game = await findGame(guildId);
  const channels = await interaction.guild.channels.fetch();
  const organizedChannels = organizeChannels(channels);
  const aliveRole = await getRole(interaction, roleNames.ALIVE);
  if (game.wolf_double_kill && !hasDoubleTargetSelected) {
    return organizedChannels?.werewolves?.send(
      `${aliveRole} You've got a double serving on the menu tonight! But don't just feast on one unlucky soul, pick another before the moon sets. We wouldn't want you to miss out on dessert, would we? Use the \`/kill\` command again to select the second target.`
    )
  }
  if (noTargetSelected) {
    return organizedChannels?.werewolves?.send(
      `${aliveRole} It's dinnertime! We wouldn't want any hangry werewolves roaming the village, now would we? It's time to pick your prey and satisfy those growling stomachs. Happy hunting!`
    )
  }
}

async function nightTimeWarning(interaction) {
  const guildId = interaction.guild.id;
  const game = await findGame(guildId);
  const settings = await findSettings(guildId);
  const channels = await interaction.guild.channels.fetch();
  const organizedChannels = organizeChannels(channels);
  const aliveRole = await getRole(interaction, roleNames.ALIVE);
  if (game.first_night) {
    const message = settings.mayor_election
      ? `## ${aliveRole} This is the first night. Mayor voting closes soon, use \`/vote\` in town-square if you haven't voted yet!`
      : `## ${aliveRole} This is the first night. Voting will start tomorrow.`;
    await organizedChannels.townSquare.send(message);
    return;
  }
  await organizedChannels.townSquare.send(
    `## ${aliveRole} 30 minutes until night`
  );
}

// Handles werewolf kill and vampire bites.
async function dayTimeJob(interaction) {
  const guildId = interaction.guild.id;
  const game = await findGame(guildId);
  const settings = await findSettings(guildId);
  // collect messages as players die
  interaction.townAnnouncements = [];

  if (game.is_day) {
    console.log("It is currently day skip");
    return;
  }

  const channels = await interaction.guild.channels.fetch();
  const organizedChannels = organizeChannels(channels);
  let message = "";

  let electedMayorId = null;
  if (game.first_night) {
    await markChaosTarget(interaction);

    if (settings.mayor_election) {
      electedMayorId = await electMayor(guildId);
      const mayorMember = electedMayorId && await fetchMember(interaction, electedMayorId);
      if (mayorMember) {
        await organizedChannels.townSquare.send(
          `## 🎩 ${mayorMember} has been elected Mayor! Their vote will now count as 2 during hangings.`
        );
      } else {
        await organizedChannels.townSquare.send(
          `## No one voted, so no Mayor was elected.`
        );
      }
    }
  }

  await copyCharacters(interaction);
  await shootCupidsArrows(interaction);

  const guardedIds = await guardPlayers(interaction);
  // serial killers can't be killed by werewolves. Message will send as being blocked by guard.
  const serialKillerIds = await getAliveSerialKillerIds(guildId);
  // a wolf's love protects their target from the whole pack, same as a guard.
  const werewolfLoveProtectedIds = await getWerewolfLoveProtectedIds(guildId);
  // smoke bombed players can't be targeted by any character power tonight.
  const smokeBombedIds = await getSmokeBombedIds(guildId);
  const werewolfKills = await getKillTargetedUsers(interaction);
  const blockedIds = [...guardedIds, ...serialKillerIds, ...werewolfLoveProtectedIds, ...smokeBombedIds];
  const smokeBombedTargetIds = _.intersection(werewolfKills, smokeBombedIds);
  const loveProtectedTargetIds = _.difference(_.intersection(werewolfKills, werewolfLoveProtectedIds), smokeBombedTargetIds);
  // Love and smoke bombs get their own explicit reveal in the werewolves channel, so keep them out of the vague guard message.
  const successfulGuardIds = _.difference(_.intersection(werewolfKills, blockedIds), [...loveProtectedTargetIds, ...smokeBombedTargetIds]);
  await sendSuccessfulGuardMessage(interaction, successfulGuardIds);

  await sendLoveProtectedMessage(interaction, loveProtectedTargetIds);
  await sendSmokeBombedKillMessage(interaction, smokeBombedTargetIds);

  if (electedMayorId && werewolfKills.includes(electedMayorId)) {
    blockedIds.push(electedMayorId);
    const mayorMember = await fetchMember(interaction, electedMayorId);
    await organizedChannels?.werewolves?.send(
      `Your attack on ${mayorMember} failed last night. They were protected because they were just elected Mayor!`
    );
  }

  const deathIds = _.difference(werewolfKills, [...blockedIds, null]);
  const vampireDeathMessages = await vampiresAttack(
    interaction,
    deathIds,
    guardedIds
  );

  const { message: werewolfKillMessage, savedIds } = await killPlayers(interaction, deathIds);
  message += werewolfKillMessage;
  const confirmedDeathIds = _.difference(deathIds, savedIds);
  message += await executeSerialKillerKill(interaction, guardedIds, confirmedDeathIds, electedMayorId);
  let starveMessage = ""
  if (game.is_baker_dead) {
    starveMessage = await starveUser(interaction, confirmedDeathIds);
  }

  if (game.bot_has_gun) {
    await botShoots(interaction);
  }

  await cursePlayers(interaction);
  await returnMutedPlayers(interaction, guildId);
  await investigatePlayers(interaction)
  await givePower(interaction)
  await mutePlayers(interaction, guildId)
  await removeStunnedUsers(interaction)
  await removeSmokeBombs(interaction)

  await updateGame(guildId, {
    wolf_double_kill: false,
    is_day: true,
    first_night: false,
  });

  if (!message && !starveMessage && !vampireDeathMessages) {
    const survivedGif = await getRandomGif("we survived");
    message = `[No one died](${survivedGif || ""}) last night.`;
  }

  if (message) {
    await organizedChannels.townSquare.send(
      `## ${message}`
    );
  }
  if (starveMessage) {
    await organizedChannels.townSquare.send(`## ${starveMessage}`)
  }
  if (vampireDeathMessages) {
    await organizedChannels.townSquare.send(`## ${vampireDeathMessages}`)
  }
  await organizedChannels.townSquare.send('# **It is day time**')
  const alivePlayersMessage = await buildAlivePlayersMessage(interaction, organizedChannels.townSquare);
  await organizedChannels.townSquare.send(alivePlayersMessage);
  await checkGame(interaction);
}

// Handles town votes and death
async function nightTimeJob(interaction) {
  console.log("Running Night Job")
  const guildId = interaction.guild.id;
  const channels = await interaction.guild.channels.fetch();
  const organizedChannels = organizeChannels(channels);
  const game = await findGame(guildId);
  const settings = await findSettings(interaction.guild.id);
  // collect messages as players die
  interaction.townAnnouncements = [];

  if (game.first_night) {
    await updateGame(guildId, {
      is_day: false,
    });
    await organizedChannels?.werewolves?.send(
      "This is the first night. Choose someone to kill with the `/kill` command."
    );
    await organizedChannels?.bodyguard?.send(
      "This is the first night. Choose someone to guard with the `/guard` command."
    );
    await organizedChannels?.seer?.send(
      "This is the first night. Choose someone to investigate with the `/investigate` command."
    );
    await organizedChannels?.witch?.send(
      "This is the first night. Choose someone to curse with the `/curse` command."
    );
    await organizedChannels?.vampires?.send(
      "This is the first night. Choose someone to bite with the `/vampire_bite` command."
    );
    await organizedChannels?.outCasts?.send(
      "This is the first night. Choose someone to mute with the `/mute` command."
    );
    for (const channel of organizedChannels?.serialKillerChannels || []) {
      await channel.send("This is the first night. Choose someone to kill with the `/kill` command.");
    }
    return;
  }
  if (!game.is_day) {
    console.log("It is currently night skip");
    return;
  }
  
  if (settings.can_whisper) {
    await resetUserWhisperCount(guildId)
  }
  await removeStunnedUsers(interaction)

  if (settings.reveal_votes_before_hanging) {
    const votersMessage = await getAllVotersMessage(guildId, await fetchMembers(interaction));
    await organizedChannels.townSquare.send(
      `## 📣 The votes are in!\n${votersMessage}`
    );
  }

  const chaosWinsIds = await handleVotingDeath(interaction)
  await clearPicksOnDeadPlayers(interaction)
  await removeBlackmails(guildId)
  await activateArmedSmokeBombs(interaction)
  await checkGame(interaction, chaosWinsIds);
}

async function handleVotingDeath(interaction) {
  const playersDeathInfo = await handleHangingVotes(interaction)
  await votingDeathMessage({ interaction, playersDeathInfo })

  await updateGame(interaction.guild.id, {
    is_day: false,
  });
  return getChaosWinIds(playersDeathInfo);
}

function warningTime(hour, minute) {
  if (minute < 0) {
    minute = 60 + minute;
    hour -= 1;
    if (hour < 0) {
      hour = 23;
    }
  }

  if (minute > 60) {
    minute = minute - 60;
    hour += 1;
    if (hour > 24) {
      hour = 0;
    }
  }

  return {hour, minute}
}

function createScheduleRule(hour, minute) {
  const scheduleRule = new schedule.RecurrenceRule();
  scheduleRule.minute = minute;
  scheduleRule.hour = hour;
  scheduleRule.tz = process.env.TIME_ZONE_TZ;
  return scheduleRule;
}

module.exports = {
  timeScheduling,
  dayTimeJob,
  nightTimeJob,
};
