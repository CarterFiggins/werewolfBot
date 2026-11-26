const _ = require("lodash");
const { findAllUsers, updateUser } = require("../werewolf_db");
const { organizeChannels } = require("./channelHelpers");
const { characters } = require("./characterHelpers/characterUtil");
const { fetchMember } = require("./discordHelpers");

// Night power picks can be made during the day, so a player (or their target)
// can die before the picks are used in the morning. Call this after deaths that
// happen while picks are waiting (hangings at nightfall, gun shots).
// Do NOT call this during the morning resolution in dayTimeJob; each power
// already handles targets that died that night.
const nightPicks = [
  {
    field: "kill_targeted_user_ids",
    isList: true,
    appliesTo: (user) => user.character === characters.WEREWOLF,
    channel: ({ organizedChannels }) => organizedChannels.werewolves,
    command: "/kill",
  },
  {
    field: "serial_kill_target_id",
    appliesTo: (user) => user.character === characters.SERIAL_KILLER,
    channel: ({ picker, channels }) => channels.get(picker.channel_id?.toString()),
    command: "/kill",
  },
  {
    field: "bite_user_id",
    appliesTo: (user) => user.is_vampire,
    channel: ({ organizedChannels }) => organizedChannels.vampires,
    command: "/vampire_bite",
  },
  {
    field: "guarded_user_id",
    appliesTo: (user) => user.character === characters.BODYGUARD,
    channel: ({ organizedChannels }) => organizedChannels.bodyguard,
    command: "/guard",
  },
  {
    field: "investigateUserId",
    appliesTo: (user) => [characters.SEER, characters.FOOL].includes(user.character),
    channel: ({ picker, channels }) => channels.get(picker.channel_id?.toString()),
    command: "/investigate",
  },
  {
    field: "target_cursed_user_id",
    appliesTo: (user) => user.character === characters.WITCH,
    channel: ({ organizedChannels }) => organizedChannels.witch,
    command: "/curse",
  },
  {
    field: "muteUserId",
    appliesTo: (user) => user.character === characters.GROUCHY_GRANNY,
    channel: ({ organizedChannels }) => organizedChannels.outCasts,
    command: "/mute",
  },
  {
    field: "giving_user_id",
    // the power being given stays with the monarch so they can pick someone else
    clearAlso: { giving_power: null },
    appliesTo: (user) => user.character === characters.MONARCH,
    channel: ({ organizedChannels }) => organizedChannels.monarch,
    command: "/bestow_power",
  },
];

function emptyValue(pick) {
  return pick.isList ? [] : null;
}

async function clearPicksOnDeadPlayers(interaction) {
  const guildId = interaction.guild.id;
  const channels = interaction.guild.channels.cache;
  const organizedChannels = organizeChannels(channels);

  const cursor = await findAllUsers(guildId);
  const users = await cursor.toArray();
  const deadIds = new Set(_.map(_.filter(users, "is_dead"), "user_id"));

  if (deadIds.size === 0) {
    return;
  }

  for (const picker of users) {
    const update = {};
    const messages = [];

    for (const pick of nightPicks) {
      const value = picker[pick.field];
      if (_.isEmpty(value)) {
        continue;
      }

      // A dead player's picks are cleared without a message.
      if (picker.is_dead) {
        update[pick.field] = emptyValue(pick);
        Object.assign(update, pick.clearAlso);
        continue;
      }

      const targetIds = pick.isList ? value : [value];
      const deadTargetIds = _.filter(targetIds, (id) => deadIds.has(id));
      if (_.isEmpty(deadTargetIds)) {
        continue;
      }

      update[pick.field] = pick.isList ? _.difference(value, deadTargetIds) : null;
      Object.assign(update, pick.clearAlso);

      if (!pick.appliesTo(picker)) {
        continue;
      }
      const channel = pick.channel({ picker, channels, organizedChannels });
      for (const deadId of deadTargetIds) {
        messages.push({ channel, deadId, command: pick.command });
      }
    }

    if (_.isEmpty(update)) {
      continue;
    }

    await updateUser(picker.user_id, guildId, update);

    if (_.isEmpty(messages)) {
      continue;
    }
    const pickerMember = await fetchMember(interaction, picker.user_id);
    for (const { channel, deadId, command } of messages) {
      const deadMember = await fetchMember(interaction, deadId);
      const deadUser = _.find(users, { user_id: deadId });
      const deadName = deadMember || deadUser?.nickname || deadUser?.name;
      await channel?.send(
        `${pickerMember || picker.nickname || picker.name}, your target ${deadName} has died. Choose someone new for tonight with \`${command}\`.`
      );
    }
  }
}

module.exports = {
  clearPicksOnDeadPlayers,
};
