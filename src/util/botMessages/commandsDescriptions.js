const { showAllPowerUpMessages } = require("../commandHelpers");

module.exports = {
  commandsIntro: `# Commands

Commands are actions you can do in the game. To browse the commands type **/** in discord at the start of your message. A list should pop up with all the commands. Continue to type to search for a command.
  `,
  commandList: [
    {
      label: 'View All',
      role: 'All',
      emoji: '👀',
      description: '# All Commands'
    },
    {
      label: '/playing',
      role: 'everyone',
      emoji: '▶️',
      description: `### /playing
This is how you let the werewolf bot know you want to play the next round. It will give you the Playing role. There needs to be 5 players to start the game.`
    },
    {
      label: '/stop_playing',
      role: 'everyone',
      emoji: '⏹️',
      description: `### /stop_playing
If you decide you don't want to play use this command and it will remove the Playing role.`
    },
    {
      label: '/join_the_dead',
      role: 'everyone',
      emoji: '👁️',
      description: `### /join_the_dead
Join the dead when a game has already started so you can talk about what is happening in the game.`
    },
    {
      label: '/vote (target)',
      role: 'everyone',
      emoji: '✉️',
      description: `### /vote (target)
When you have the Alive Role you will be able to use the \`/vote\` command. The vote command only works during the day. To use, select the command and hit enter. You will then see options to select a user. Select a user with the Alive Role to vote for them to be hanged. This is the best way the village could think of to decide who should die. Daily hanging is at 8pm MST. Whoever gets the most votes gets the noose.`
    },
    {
      label: '/show votes',
      role: 'everyone',
      emoji: '📬',
      description: `### /show votes
This will show the current vote status in the game. It will show the players name and the vote count next to it. During the Mayor election on the first night, or if Anonymous Voting is turned on, votes are secret — this will only show how many votes have been cast.`
    },
    {
      label: '/show voters_for (player optional)',
      role: 'everyone',
      emoji: '💌',
      description: `### /show voters_for (player optional)
Shows who voted for who. Can target a user or run without a target to see who everyone voted for. During the Mayor election on the first night, or if Anonymous Voting is turned on, votes are secret and this will show nothing.`
    },
    {
      label: '/who_is_alive',
      role: 'everyone',
      emoji: '❤️',
      description: `### /who_is_alive
Shows who is alive in the game. This will also show the number of werewolves and villagers left in the game.`
    },
    {
      label: '/who_am_i',
      role: 'everyone',
      emoji: '🥸',
      description: `### /who_am_i
Shows you your character in the game.`
    },
    {
      label: '/kill (target)',
      role: 'werewolf, cub, serial killer',
      emoji: '🗡️',
      description: `### /kill (target)
This is a Werewolf and Serial Killer command. Werewolves use it at night in the werewolf channel; serial killers use it in the serial-killer channel. You may change your target using this same command. Each werewolf can target a player — if targets don't match, the bot picks one. The serial killer can only target one player per night. Serial killers are not a team and can target each other. You can pick your target during the day to plan ahead, and it will be used that night. If your target dies before then, you will be told to pick someone new.`
    },
    {
      label: '/guard (target)',
      role: 'bodyguard',
      emoji: '🛡️',
      description: `### /guard (target)
This is a Bodyguard command. It is used at night in the bodyguard channel to guard an alive player. If a werewolf targets this player they will not die. If someone is going to get hanged, the guard cannot save them. Use by typing the command and hitting enter and choosing a player to guard. You can pick your target during the day to plan ahead, and it will be used that night. If your target dies before then, you will be told to pick someone new.`
    },
    {
      label: '/investigate (target)',
      role: 'seer, fool',
      emoji: '🔍',
      description: `### /investigate (target)
This is a Seer and Fool's command. It is used at night in the seer channel to investigate an alive player. After selecting a player, the Werewolf Bot will tell you in the morning if that player is a werewolf or not. Use by typing the command and hitting enter and choosing a player to investigate. You can pick your target during the day to plan ahead, and it will be used that night. If your target dies before then, you will be told to pick someone new.`
    },
    {
      label: '/shoot (target)',
      role: 'hunter or gun ability',
      emoji: '🔫',
      description: `### /shoot (target)
If the hunter is killed they will be in an injured state and can use this command to shoot a target. This command is also used when a player has a gun. If a player has a gun they can use the command at any time to shoot a player. A hunter can also be given a gun. They can shoot using the gun ability and then shoot again when injured.`
    },
    {
      label: '/whisper (player) (message)',
      role: 'everyone',
      emoji: '🔉',
      description: `### /whisper (player) (message)
Players can use this command to talk to other players in private. (Dead and non-players will be able to see what is being said in the after-life channel.) The message will be sent by the bot and it will also display in the afterlife for the dead to see. You can only whisper once per day. Whispering resets after the day cycle ends.`
    },
    {
      label: '/curse (target)',
      role: 'witch',
      emoji: '💀',
      description: `### /curse (target)
This is the Witch command. Use it in the witch channel. Use this command to select who will be cursed. If you change your mind, use the command on a different player. The curse will be final when it becomes day. If the witch is hanged, shot, or murdered by the serial killer, then whoever is cursed will die, except werewolves and vampires. You can pick your target during the day to plan ahead, and it will be used that night. If your target dies before then, you will be told to pick someone new.`
    },
    {
      label: '/vampire_bite (target)',
      role: 'vampire king, vampire',
      emoji: '🧛',
      description: `### /vampire_bite (target)
This is the Vampires command. Use it in the vampire channel. Each vampire is able to bite one other player each night. When a villager is bitten twice they turn into a vampire and are able to use this command. If they try to bite a werewolf or bite the same target as the werewolves they will die. The admin can change the settings to protect the first vampire (vampire king) from dying this way. The bodyguard, witch, werewolves, and chaos demon cannot be converted into a vampire. You can pick your target during the day to plan ahead, and it will be used that night. If your target dies before then, you will be told to pick someone new.`
    },
    {
      label: '/copy (target)',
      role: 'doppelganger',
      emoji: '©',
      description: `### /copy (target)
This is the Doppelganger command. Use it to copy a players character and become that charter the next day. This command only works on the first day/night and will not work after that. If the doppelganger does not use it, the bot will pick a character for them. This command can be used anywhere and will keep the bot reply private. You can change your target multiple times before the next day.`
    },
    {
      label: '/mute (target)',
      role: 'grouchy granny',
      emoji: '🔇',
      description: `### /mute (target)
This is the Grouchy Granny command. Use it in the outcasts channel, during the day or at night. The mute starts the next morning and lasts that day and through the night. While the player is muted they will be able to leave messages in the outcast channel. The mute will be removed the next morning and the granny will not be able to mute them again. This will stop a player from using a night power, e.g., the seer will not be able to investigate, or the vampire will not be able to bite. You can pick your target during the day to plan ahead, and it will be used that night. If your target dies before then, you will be told to pick someone new.`
    },
    {
      label: '/bestow_power (target) (power)',
      role: 'Monarch',
      emoji: '🎁',
      description: `### /bestow_power (target) (power)
This is the Monarch command. It is used to give powers to another player. The Monarch cannot give powers to themselves because that would be selfish. You can pick who gets a power during the day to plan ahead, and it will be given that night. If they die before then, you will be told to pick someone new. Powers that can be given.\n${showAllPowerUpMessages()}`
    },
    {
      label: '/cupids_arrows (target1) (target2)',
      role: 'cupid',
      emoji: '🏹',
      description: `### /cupids_arrows (target1) (target2)
This is the Cupids command. It is used to cause two players to fall in love. The two players in love will join a private channel where they can ~~discuss strategies about the game~~ flirt. Both lovers must be alive at the end of the game to win. If they are on the same team, they win when their team wins. If they are on different teams (for example a werewolf and a villager, or a serial killer and anyone), they win when they are the last players alive, with or without Cupid. Cupid wins with them even if Cupid is dead.`
    },
  ]
}