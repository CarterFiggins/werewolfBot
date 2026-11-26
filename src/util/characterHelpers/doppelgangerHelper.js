const _ = require("lodash");
const { findUser, updateUser, findManyUsers } = require("../../werewolf_db");
const { giveChannelPermissions } = require("../channelHelpers");
const { characters } = require("./characterUtil");
const { randomUser, getPlayersCharacter } = require("../userHelpers");
const { fetchMember } = require("../discordHelpers");
const { assignChaosTarget } = require("./chaosDemonHelpers");

async function copyCharacters(interaction) {
  const cursorDoppelganger = await findManyUsers({
    guild_id: interaction.guild.id,
    character: characters.DOPPELGANGER,
  });

  const doppelgangers = await cursorDoppelganger.toArray();
  await Promise.all(
    _.map(doppelgangers, async (doppelganger) => {
      await copy(interaction, doppelganger.user_id, doppelganger.copy_user_id);
    })
  );
}

function validateCopiedCharacter(copiedCharacter) {
  if (copiedCharacter === characters.CUB) {
    return characters.WEREWOLF
  }

  return copiedCharacter
}

async function copy(interaction, doppelgangerUserId, copyUserId) {
  const guildId = interaction.guild.id;
  let copiedUserDb;
  if (!copyUserId) {
    copiedUserDb = await randomUser(guildId, { character: { $ne: characters.DOPPELGANGER } })
    copyUserId = copiedUserDb.user_id
  } else {
    copiedUserDb = await findUser(copyUserId, guildId);
  }
  const copiedCharacter = validateCopiedCharacter(copiedUserDb.character)
  const copiedAssignedIdentity = validateCopiedCharacter(copiedUserDb.assigned_identity)

  const copiedVampireKing = copiedCharacter === characters.VAMPIRE;
  const copiedWerewolf = copiedCharacter === characters.WEREWOLF;


  const userData = {
    character: copiedCharacter,
    first_bite: copiedVampireKing,
    is_vampire: copiedUserDb.is_vampire,
    is_cub: copiedUserDb.is_cub,
    copy_user_id: null,
  }

  if (copiedWerewolf) {
    userData.kill_targeted_user_ids = [];
  }

  if (copiedCharacter === characters.SERIAL_KILLER) {
    userData.serial_kill_target_id = null;
  }

  if (copiedCharacter === characters.CHAOS_DEMON) {
    // the doppelganger gets their own random target, not the copied demon's
    userData.chaos_target_user_id = null;
  }

  await updateUser(doppelgangerUserId, guildId, userData);

  const doppelgangerMember = await fetchMember(interaction, doppelgangerUserId);
  const copiedMember = await fetchMember(interaction, copyUserId);
  const organizedChannels = await giveChannelPermissions({
    interaction,
    user: doppelgangerMember,
    character: copiedCharacter,
    message: characters.VILLAGER === copiedCharacter ? null : `The doppelganger ${doppelgangerMember} has joined`,
    joiningDbUser: copiedUserDb,
  });

  let isVampire = "";
  if ( copiedUserDb.is_vampire) {
    isVampire = "vampire ";
  }

  await organizedChannels.afterLife.send(
    `${doppelgangerMember} has copied ${copiedMember} and has become a ${getPlayersCharacter({ ...copiedUserDb, ...userData, is_mayor: false, is_henchman: false })}`
  );

  const copiedName = copiedMember?.nickname || copiedMember?.user?.username || copiedUserDb.nickname || copiedUserDb.name;
  try {
    await doppelgangerMember.send(
      `You copied ${copiedName}. You are now a ${isVampire}${copiedAssignedIdentity}`
    );
  } catch (e) {
    console.error(e);
    console.log("Failed to send doppelganger new character message");
  }

  if (copiedCharacter === characters.CHAOS_DEMON) {
    await assignChaosTarget(
      interaction,
      { user_id: doppelgangerUserId, chaos_target_user_id: null },
      organizedChannels
    );
  }
}

module.exports = {
  copyCharacters,
};
