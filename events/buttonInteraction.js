const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonInteraction,
    ButtonStyle,
    Client,
    EmbedBuilder,
    LabelBuilder,
    MessageFlags,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle
} = require('discord.js');

const verifySchema = require('../schemas/verifySchema');
const codesSchema = require('../schemas/codesSchema');
const { CAPTCHA_LENGTH, ICON, ROLE_ERROR, NOT_CONFIGURED, createCaptcha, giveRole, safely } = require('../utils/verification');

module.exports = {
    name: 'interactionCreate',
    /**
     * ! Check the order of how you pass parameters in your event handler
     *
     * @param {Client} client
     * @param {ButtonInteraction} interaction
     */
    async execute(client, interaction) {
        if (!interaction.isButton() || !interaction.inCachedGuild()) return;

        if (interaction.customId === 'verify-button') await safely(interaction, sendCaptcha);
        if (interaction.customId === 'captcha-button') await safely(interaction, askForCode);
    }
};

/** "Verify" button: sends the member a new captcha. */
async function sendCaptcha(interaction) {
    const { guild, member } = interaction;

    // Discord only waits 3 seconds, and drawing the captcha takes time.
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    if (member.id === guild.ownerId) {
        return interaction.editReply("✅ You don't need to verify yourself because you are the owner of the server.");
    }

    const settings = await verifySchema.findOne({ guildId: guild.id });
    if (!settings) return interaction.editReply(NOT_CONFIGURED);

    if (member.roles.cache.has(settings.roleId)) return interaction.editReply('✅ You are already verified.');

    // Someone who was verified, left and came back doesn't need another captcha.
    const user = { guildId: guild.id, userId: member.id };
    if (await codesSchema.exists({ ...user, verified: true })) {
        const given = await giveRole(member, settings.roleId);
        return interaction.editReply(given ? '✅ You are already verified.' : ROLE_ERROR);
    }

    const { code, image } = await createCaptcha();
    await codesSchema.updateOne(user, { captchaCode: code }, { upsert: true });

    const embed = new EmbedBuilder()
        .setAuthor({ name: 'Captcha System', iconURL: ICON })
        .setDescription('This is your captcha code.')
        .setColor('Green')
        .setImage(`attachment://${image.name}`);

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('captcha-button')
            .setEmoji('🤖')
            .setLabel('Send captcha')
            .setStyle(ButtonStyle.Success)
    );

    return interaction.editReply({ embeds: [embed], components: [row], files: [image] });
}

/** "Send captcha" button: opens the form to write the code. */
async function askForCode(interaction) {
    const code = new LabelBuilder()
        .setLabel('Captcha code')
        .setTextInputComponent(
            new TextInputBuilder()
                .setCustomId('captcha-code')
                .setPlaceholder('Write the captcha code...')
                .setStyle(TextInputStyle.Short)
                .setMinLength(CAPTCHA_LENGTH)
                .setMaxLength(CAPTCHA_LENGTH)
                .setRequired(true)
        );

    return interaction.showModal(
        new ModalBuilder()
            .setCustomId('captcha-modal')
            .setTitle('Verification')
            .addLabelComponents(code)
    );
}
