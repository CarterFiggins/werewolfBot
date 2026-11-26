require("dotenv").config();
const _ = require("lodash");
const { findSettings } = require("../werewolf_db");
const { characters } = require("./characterHelpers/characterUtil");
const { PowerUpNames } = require("./powerUpHelpers");

/* 
To add a new game command add it to the
  1. commandNames
  2. add new file for command
*/
const commandNames = {
  // Fun Commands
  GIF: "gif",
  INFO: "info",
  PING: "ping",
  // Admin commands
  SERVER_SETUP: "server_setup",
  FORCE_PLAYING: "force_playing",
  CREATE_GAME: "start_game",
  REMOVE_GAME: "end",
  RESET_SCHEDULING: "reset_scheduling",
  DAY_TIME: "day_time",
  NIGHT_TIME: "night_time",
  SETTINGS: "settings",
  ANNOUNCE_NEW_GAME: "announce_new_game",
  // Player game commands
  PLAYING: "playing",
  JOIN_THE_DEAD: "join_the_dead",
  STOP_PLAYING: "stop_playing",
  WHO_IS_ALIVE: "who_is_alive",
  WHO_AM_I: "who_am_i",
  SHOW_VOTES: "votes",
  SHOW_VOTERS_FOR: "voters_for",
  VOTE: "vote",
  KILL: "kill",
  INVESTIGATE: "investigate",
  GUARD: "guard",
  SHOOT: "shoot",
  WHISPER: "whisper",
  PERMISSION_RESET: "permission_reset",
  CURSE: "curse",
  VAMPIRE_BITE: "vampire_bite",
  COPY: "copy",
  MUTE: "mute",
  CHAOS_TARGET: "chaos_target",
  RANDOM_VOTE: "random_vote",
  BESTOW_POWER: "bestow_power",
  CUPIDS_ARROWS: "cupids_arrows",
  // power up commands
  ALLIANCE_DETECTOR: "alliance_detector",
  PREDATOR_VISION: "predator_vision",
  STUN: "stun",
  STEAL: "steal",
  SMOKE_BOMB: "smoke_bomb",
  BLACKMAIL: "blackmail",
  RUMOR: "rumor",
};

const voteText =
  "Every day you may vote to hang someone by using the `/vote` command in the town square.";

const powerUpMessages = new Map([
  [
    PowerUpNames.GUN,
    "You have a gun with one bullet. You can use the `/shoot` command once this game at any time. People will know it was you who fired the gun.",
  ],
  [
    PowerUpNames.SHIELD,
    "You have a shield. It will protect you once from death. The shield will not protect from a vampire bite.",
  ],
  [
    PowerUpNames.ALLIANCE_DETECTOR,
    "You have an Alliance Detector! Use `/alliance_detector` to check two players. It will tell you if they are on the same team or not.",
  ],
  [
    PowerUpNames.PREDATOR_VISION,
    "You have Predator vision which allows you to look at a player and find their true character. Use command `/predator_vision` to see the player's true role.",
  ],
  [
    PowerUpNames.STEAL,
    "You can steal a power up from another player. Use command `/steal` to steal.",
  ],
  [
    PowerUpNames.STUN,
    "You can stun a player removing their ability to vote or use their night ability. Use command `/stun` to stun a player.",
  ],
  [
    PowerUpNames.BLACKMAIL,
    "You have dirt on someone. Once per game, use `/blackmail` during the day on a player. For the rest of that day their vote will follow yours and they can't change it. They won't know who is blackmailing them.",
  ],
  [
    PowerUpNames.SMOKE_BOMB,
    "You have a smoke bomb. Use `/smoke_bomb` at night to disappear until morning, or use it during the day to set it up so it goes off when night falls. No character power will work on you that night (werewolves, vampires, serial killer, seer, bodyguard, witch, granny, monarch) and gun shots will miss. Other power ups still work on you.",
  ],
  [
    PowerUpNames.RUMOR,
    "You have heard a rumor. Use `/rumor` to pick three other players. You will learn the true role of one of them, but not which one.",
  ],
]);

function showAllPowerUpMessages() {
  return _.join(
    _.map(Array.from(powerUpMessages.entries()), ([name, message]) => {
      return `* **${name}**: ${message}`;
    }),
    "\n"
  );
}

async function sendGreeting(interaction, user) {
  try {
    const member = await interaction.guild.members.fetch(user.id);
    const settings = await findSettings(interaction.guild.id);
    if (member.user.bot) {
      return;
    }

    const villagerMessage = `You are a **Villager!**\nYour job is to find out who is a werewolf and hang them for their crimes.\n${voteText}\nBe careful at night, the werewolves are hungry.\n`;
    const bakerMessage = `You are the **Baker**.\nYou make all the bread for the village.\n${voteText}\nIf you die, then the villagers will start to die from starvation one by one every day.\nWerewolves, vampires, hunter(s), and the serial killer will not starve.\nWith the knowledge to make bread comes great responsibility.`;
    const hunterMessage = `You are the **Hunter**.\n${voteText}\nWhen you die, you will be able to shoot one player using the \`/shoot\` command in town-square.\nTry and hit a werewolf to help out the villagers.`;

    switch (user.info.assigned_identity) {
      case characters.VILLAGER:
        await member.send(villagerMessage);
        break;
      case characters.WEREWOLF:
        await member.send(
          `You are a **Werewolf!**\nDon't let the villagers know or they will hang you! It is not your fault they are so tasty.\n${voteText}\nAt night use the \`/kill\` command to target a villager to be killed.\nYou can change your target by using the same command.\nThe werewolf team can only target one villager per night.\n`
        );
        break;
      case characters.SEER:
        await member.send(
          `You are a **Seer!**\nYou have been chosen by the spirits to help the villagers get rid of the werewolves.\n${voteText}\nAt night use the \`/investigate\` command to see if a player's character is a werewolf or a villager.\nRemember you have a chance of being a fool.`
        );
        break;
      case characters.BODYGUARD:
        await member.send(
          `You are a **Bodyguard!**\nYour job is to guard the village from the werewolves.\n${voteText}\nAt night use the \`/guard\` command to guard a player from the werewolves.\nIf the werewolves choose the player you guarded, then no one will die that night.\nYou may guard yourself, but you can't guard someone twice in a row.\n`
        );
        break;
      case characters.MASON:
        await member.send(
          `You are a **Mason**.\nYou belong to a super secret group.\nEveryone in the mason group is to be trusted and is not a werewolf.\n${voteText}\nIf the bodyguard protects one of the masons, they get to join your super cool group.\n`
        );
        break;
      case characters.APPRENTICE_SEER:
        await member.send(
          `You are the **Apprentice Seer**.\n${voteText}\nYou start as a regular villager but if the seer dies, you become the new seer and pick up where they left off.\nWhen that day comes, use the \`/investigate\` command at night to see if a player's character is a werewolf or a villager.\n`
        );
        break;
      case characters.BAKER:
        await member.send(bakerMessage);
        break;
      case characters.HUNTER:
        await member.send(hunterMessage);
        break;
      case characters.WITCH:
        await member.send(
          `You are a **Witch**.\n${voteText}\nYou are on the werewolf team, but you don't know which players are the werewolves.\nYou can curse a player in the game with the \`/curse\` command.\nIf you are hanged by the villagers, shot, or murdered by the serial killer, the players that are cursed will die.\nWerewolves are not affected by the curse.\nIf the werewolves kill you or you starve, your curse does nothing.`
        );
        break;
      case characters.VAMPIRE:
        await member.send(
          `You are a **Vampire King**\n${voteText}\nVampires are on their own team. Bite other players to turn them into a vampire by using the command \`/vampire_bite\`.\nIf you try to bite a werewolf, you die.\nIf you bite someone the same night as the werewolves kill that victim, you will also die.\nYou have to bite the victim **2 times** before they turn into a vampire.`
        );
        break;
      case characters.DOPPELGANGER:
        await member.send(
          `You are a **Doppelganger**\n${voteText}\nYou don't know what team you are on yet. Use the \`/copy\` command to copy another player's character. If that player has a chat, you will join them. If you do not choose by the next day, the bot will choose for you.`
        );
        break;
      case characters.GROUCHY_GRANNY:
        await member.send(
          `You are a **Grouchy Granny**\n${voteText}\nYou can mute someone out of town square using the \`/mute\` command for the rest of the day and night. They will come back tomorrow, but while they are gone, they will be able to leave messages in the outcast channel. This will not allow them to use their night power. You will not be able to mute the same player for the rest of the game.`
        );
        break;
      case characters.CHAOS_DEMON:
        await member.send(
          `You are a **Chaos Demon**\n${voteText}\nYou are on your own team. On the first night target a player using \`/chaos_target\`.\nTo win the game, you must get the player that was targeted hanged. If that player dies in a different way, you will die.`
        );
        break;
      case characters.MONARCH:
        await member.send(
          `You are a **Monarch**\n${voteText}\nYou can \`/bestow_power\` to a player, but each power can only be given once, and not to the same player twice. Choose wisely who gets them. Help the villagers win!\nHere are all the powers you can give, and the message that will be sent to the player who gets them.\n${showAllPowerUpMessages()}`
        );
        break;
      case characters.CUPID:
        await member.send(
          `You are **Cupid**\n${voteText}\nOn the first night, use \`/cupids_arrows\` to pick two users that will fall in love. Cupid will not be able to whisper to the couple (They think it's true love, don't ruin it!) If one of them dies, the other will die from a broken heart. How the couple wins: if both lovers are on the same team, they win when their team wins. If they are on different teams (for example a werewolf and a villager, or a serial killer and anyone), they win when they are the last players alive, with or without Cupid. As Cupid, you win with the couple, even if you are dead. Help them survive to the end. Cupid counts as a villager. If one of the couple is a werewolf, neither they nor the rest of the pack can bring themselves to kill their partner. If one of the couple is a serial killer, they can't bring themselves to kill their partner either.`
        );
        break;
      case characters.SERIAL_KILLER:
        await member.send(
          `You are a **Serial Killer!**\nYour goal is to be the last one standing — eliminate everyone else.\n${voteText}\nEach night, use the \`/kill\` command in the #serial-killer channel to target a player.\nThe werewolves cannot harm you, but a bodyguard can block your kill.\nThe town will never suspect you.\n`
        );
        break;
      case characters.LITTLE_GIRL:
        await member.send(
          `You are the **Little Girl**.\n${voteText}\nYou have your own private channel where every whisper sent between players will be echoed to you, but you will not be told who sent it or who received it.\nListen closely, the villagers are counting on you to piece together what you overhear.`
        );
        break;
    }

    if (settings.enable_power_ups) {
      let powerUpAmount = []
      for (const powerKey in user.info.power_ups) {
        if (user.info.power_ups[powerKey]) {
          member.send(`POWER UP! ${powerUpMessages.get(powerKey)}`);
          powerUpAmount.push(`${powerKey}: ${user.info.power_ups[powerKey]}`);
        }
      }
      member.send(`Amount of power ups:\n${powerUpAmount.join("\n")}`);
    }
  } catch (error) {
    console.error(error);
    console.log(user);
  }
}

module.exports = {
  sendGreeting,
  powerUpMessages,
  commandNames,
  characters,
  showAllPowerUpMessages,
};
