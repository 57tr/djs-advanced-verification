const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelType,
    ChatInputCommandInteraction,
    Client,
    EmbedBuilder,
    InteractionContextType,
    MessageFlags,
    PermissionFlagsBits,
    SlashCommandBuilder
} = require('discord.js');

const verifySchema = require('../../schemas/verifySchema');
const { ICON, safely } = require('../../utils/verification');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setup')
        .setDescription('Set up verification system.')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .setContexts(InteractionContextType.Guild)
        .addChannelOption(channel =>
            channel
                .setName('channel')
                .setDescription('Channel where the bot will send the verification message.')
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(true)
        )
        .addRoleOption(role =>
            role
                .setName('role')
                .setDescription('Role to be granted to verified users.')
                .setRequired(true)
        ),
    /**
     * ! Check the order of how you pass parameters in your slash command handler
     *
     * @param {Client} client
     * @param {ChatInputCommandInteraction} interaction
     */
    async execute(client, interaction) {
        await safely(interaction, setUp);
    }
};

async function setUp(interaction) {
    const { options, guild } = interaction;
    const channel = options.getChannel('channel');
    const role = options.getRole('role');

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    // Better to find out now than when the first member tries to verify.
    if (role.id === guild.id || role.managed || !role.editable) {
        return interaction.editReply(`❌ I can't give ${role} to anyone. Choose a normal role below mine, and check that I have the \`Manage Roles\` permission.`);
    }

    await verifySchema.updateOne({ guildId: guild.id }, { roleId: role.id }, { upsert: true });

    try {
        await channel.send(verificationPanel(guild));
    } catch (error) {
        console.error('Could not send the verification panel:', error.message);
        return interaction.editReply(`❌ I can't send messages in ${channel}. Check my permissions there and try again.`);
    }

    const embed = new EmbedBuilder()
        .setAuthor({ name: 'Verification setup completed successfully', iconURL: ICON })
        .setDescription('> Correctly configured the verification system.')
        .addFields(
            { name: 'Channel:', value: `${channel}` },
            { name: 'Verified role:', value: `${role}` }
        )
        .setColor('Green');

    return interaction.editReply({ embeds: [embed] });
}

/** The public message with the "Verify" button. */
function verificationPanel(guild) {
    const embed = new EmbedBuilder()
        .setAuthor({ name: `${guild.name}'s - Verification`, iconURL: ICON })
        .setDescription('This server requires verification in order to access other channels, it can be verified by completing a captcha, click the button to start verification.')
        .setColor('Green')
        .setFooter({ text: 'Coded by @juan.cc02' });

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('verify-button')
            .setEmoji('✅')
            .setLabel('Verify')
            .setStyle(ButtonStyle.Success)
    );

    return { embeds: [embed], components: [row] };
}
