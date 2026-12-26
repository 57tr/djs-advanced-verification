const { Schema, model } = require('mongoose');

/** The captcha of each member. One per server: being verified in one says nothing about another. */
const codes = new Schema({
    guildId: { type: String, required: true },
    userId: { type: String, required: true },
    captchaCode: { type: String, default: null },
    verified: { type: Boolean, default: false }
});

codes.index({ guildId: 1, userId: 1 }, { unique: true });

module.exports = model('codesSchema', codes);
