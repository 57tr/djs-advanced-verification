const { test, beforeEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const { PermissionFlagsBits } = require('discord.js');

const verifySchema = require('../schemas/verifySchema');
const codesSchema = require('../schemas/codesSchema');
const setup = require('../commands/verification/setup');
const buttons = require('../events/buttonInteraction');
const modals = require('../events/modalInteraction');

// ── A database in memory, with only what the bot uses ──
const db = new Map([[verifySchema, []], [codesSchema, []]]);
const find = (model, filter) => db.get(model).find(doc => Object.entries(filter).every(([key, value]) => doc[key] === value)) ?? null;
for (const model of db.keys()) {
    mock.method(model, 'findOne', async filter => find(model, filter));
    mock.method(model, 'exists', async filter => find(model, filter));
    mock.method(model, 'updateOne', async (filter, update, { upsert } = {}) => {
        let doc = find(model, filter);
        if (!doc && upsert) db.get(model).push(doc = { ...filter });
        if (doc) Object.assign(doc, update);
    });
}
mock.method(console, 'error', () => {});

let answers;
beforeEach(() => { answers = []; for (const model of db.keys()) db.set(model, []); });

const createMember = (id, { canGiveRole = true } = {}) => {
    const cache = new Set();
    return { id, guild: { name: 'Server' }, roles: { cache, add: async role => { if (!canGiveRole) throw new Error('Missing Permissions'); cache.add(role); } } };
};
const createInteraction = (type, member, guildId, extra) => ({
    guild: { id: guildId, name: 'S'.repeat(100), ownerId: 'owner' }, member, deferred: false, replied: false,
    isButton: () => type === 'button', isModalSubmit: () => type === 'modal', inCachedGuild: () => true,
    async deferReply() { this.deferred = true; },
    async reply(message) { this.replied = true; answers.push(message); },
    async editReply(message) { assert.ok(this.deferred); answers.push(message); },
    async showModal(modal) { answers.push(modal.toJSON()); },
    ...extra
});
const press = (customId, member, guildId = 'g1') => buttons.execute(null, createInteraction('button', member, guildId, { customId }));
const write = (code, member, guildId = 'g1') => modals.execute(null, createInteraction('modal', member, guildId, { customId: 'captcha-modal', fields: { getTextInputValue: () => code } }));
const code = (userId, guildId = 'g1') => find(codesSchema, { guildId, userId })?.captchaCode;
const last = () => { const answer = answers.at(-1); return answer.content ?? answer.embeds?.[0].data.description ?? answer; };
const configure = (...guilds) => guilds.forEach(guildId => db.get(verifySchema).push({ guildId, roleId: 'verified' }));

test('a member gets a captcha, writes it and receives the role', async () => {
    configure('g1');
    const member = createMember('1');
    await press('verify-button', member);
    assert.match(code('1'), /^[0-9A-Z]{6}$/);
    assert.ok(answers[0].files[0].attachment.length > 1000, 'the image is there');

    await press('captcha-button', member);
    assert.equal(answers[1].custom_id, 'captcha-modal');

    await write('??????', member);
    assert.match(last(), /Invalid captcha code/);
    assert.equal(member.roles.cache.size, 0);

    await write(` ${code('1').toLowerCase()}`, member);
    assert.match(last(), /not a robot/);
    assert.ok(member.roles.cache.has('verified'));

    await press('verify-button', member);
    assert.match(last(), /already verified/);
});

test('being verified in one server does not verify you in another', async () => {
    configure('g1', 'g2');
    await press('verify-button', createMember('1'));
    await write(code('1'), createMember('1'));

    const inAnother = createMember('1');
    await press('verify-button', inAnother, 'g2');
    assert.equal(inAnother.roles.cache.size, 0);
    assert.ok(code('1', 'g2'));
});

test('who leaves and comes back gets the role without another captcha', async () => {
    configure('g1');
    db.get(codesSchema).push({ guildId: 'g1', userId: '1', verified: true });
    const member = createMember('1');
    await press('verify-button', member);
    assert.ok(member.roles.cache.has('verified'));
});

test('if the role cannot be given, the member is told and is not marked as verified', async () => {
    configure('g1');
    const member = createMember('1', { canGiveRole: false });
    await press('verify-button', member);
    await write(code('1'), member);
    assert.match(last(), /could not give you the role/);
    assert.ok(!find(codesSchema, { userId: '1' }).verified);
});

test('without settings, without a captcha or with a broken database, there is always an answer', async () => {
    await press('verify-button', createMember('1'));
    assert.match(last(), /not configured/);
    configure('g1');
    await write('ABCDEF', createMember('1'));
    assert.match(last(), /no pending captcha/);
    await press('verify-button', createMember('owner'));
    assert.match(last(), /owner/);
    const broken = mock.method(verifySchema, 'findOne', async () => { throw new Error('no connection'); });
    await press('verify-button', createMember('1'));
    broken.mock.restore();
    assert.match(last(), /Something went wrong/);
    const before = answers.length;
    await press('another-button', createMember('1'));
    assert.equal(answers.length, before, 'the buttons of your other systems are ignored');
});

test('/setup saves the role and sends the panel, and rejects roles the bot cannot give', async () => {
    const run = (role, send = async () => {}) => {
        const sent = [];
        const channel = { send: async message => { await send(); sent.push(message); }, toString: () => '#verify' };
        const options = { getChannel: () => channel, getRole: () => ({ toString: () => '@role', ...role }) };
        return setup.execute(null, createInteraction('command', createMember('admin'), 'g1', { options })).then(() => sent);
    };
    for (const role of [{ id: 'g1', editable: true }, { id: 'bot', managed: true, editable: true }, { id: 'high', editable: false }]) {
        assert.equal((await run(role)).length, 0);
        assert.match(last(), /can't give/);
    }
    const [panel] = await run({ id: 'verified', editable: true });
    assert.equal(panel.components[0].toJSON().components[0].custom_id, 'verify-button');
    assert.match(last(), /Correctly configured/);

    await run({ id: 'other', editable: true });
    assert.deepEqual(db.get(verifySchema), [{ guildId: 'g1', roleId: 'other' }], 'one per server');

    await run({ id: 'verified', editable: true }, async () => { throw new Error('Missing Access'); });
    assert.match(last(), /can't send messages/);
    assert.equal(setup.data.toJSON().default_member_permissions, String(PermissionFlagsBits.Administrator));
});
