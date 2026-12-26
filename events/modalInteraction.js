const { Client, EmbedBuilder, MessageFlags, ModalSubmitInteraction } = require('discord.js');

const verifySchema = require('../schemas/verifySchema');
const codesSchema = require('../schemas/codesSchema');
const { ROLE_ERROR, NOT_CONFIGURED, giveRole, safely } = require('../utils/verification');

module.exports = {
    name: 'interactionCreate',
    /**
     * ! Check the order of how you pass parameters in your event handler
     *
     * @param {Client} client
     * @param {ModalSubmitInteraction} interaction
     */
    async execute(client, interaction) {
        if (!interaction.isModalSubmit() || !interaction.inCachedGuild()) return;

        if (interaction.customId === 'captcha-modal') await safely(interaction, checkCode);
    }
};

/** Compares the code the member wrote with the one in their captcha. */
async function checkCode(interaction) {
    const { fields, guild, member } = interaction;
    const written = fields.getTextInputValue('captcha-code').trim().toUpperCase();

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const settings = await verifySchema.findOne({ guildId: guild.id });
    if (!settings) return interaction.editReply(NOT_CONFIGURED);

    const user = { guildId: guild.id, userId: member.id };
    const data = await codesSchema.findOne(user);
    if (data?.verified) return interaction.editReply('✅ You are already verified.');
    if (!data?.captchaCode) return interaction.editReply('❌ You have no pending captcha. Press the `Verify` button to get one.');

    if (data.captchaCode !== written) {
        const embed = new EmbedBuilder()
            .setDescription(`Invalid captcha code: ${written}`)
            .setColor('Red');

        return interaction.editReply({ embeds: [embed] });
    }

    // The role goes first: if it fails, the member can try again with the same captcha.
    if (!await giveRole(member, settings.roleId)) return interaction.editReply(ROLE_ERROR);
    await codesSchema.updateOne(user, { verified: true, captchaCode: null });

    return interaction.editReply('✅ We have verified that you are not a robot. Welcome to our server, have a good time.');
}
