const { AttachmentBuilder, MessageFlags } = require('discord.js');
const { Captcha } = require('captcha-canvas');

const CAPTCHA_LENGTH = 6;
const ICON = 'https://i.imgur.com/6gvcooF.gif';

/** Draws a new captcha. Change its look here. */
async function createCaptcha() {
    const captcha = new Captcha();
    captcha.addDecoy();
    captcha.drawTrace();
    captcha.drawCaptcha({ characters: CAPTCHA_LENGTH });

    const image = new AttachmentBuilder(await captcha.png, { name: 'captcha.png', description: 'Captcha image' });
    return { code: captcha.text, image };
}

/** Gives the verified role. Returns false if Discord doesn't let the bot do it. */
async function giveRole(member, roleId) {
    try {
        await member.roles.add(roleId);
        return true;
    } catch (error) {
        console.error(`Could not give the role ${roleId} in ${member.guild.name}:`, error.message);
        return false;
    }
}

const ROLE_ERROR = '❌ I could not give you the role. Please tell an administrator to check that I have the `Manage Roles` permission and that my role is above the verified one.';
const NOT_CONFIGURED = '❌ The verification system is not configured. Please tell an administrator to run `/setup`.';

/** Runs a handler and, if something breaks, tells the member instead of leaving them waiting. */
async function safely(interaction, handler) {
    try {
        await handler(interaction);
    } catch (error) {
        console.error('Verification error:', error);
        const content = '❌ Something went wrong, please try again.';
        const answer = interaction.deferred || interaction.replied
            ? interaction.editReply({ content })
            : interaction.reply({ content, flags: MessageFlags.Ephemeral });
        await answer.catch(() => {});
    }
}

module.exports = { CAPTCHA_LENGTH, ICON, ROLE_ERROR, NOT_CONFIGURED, createCaptcha, giveRole, safely };
