const { Schema, model } = require('mongoose');

/** The settings of each server: which role a verified member gets. */
const verify = new Schema({
    guildId: { type: String, required: true, unique: true },
    roleId: { type: String, required: true }
});

module.exports = model('verifySchema', verify);
