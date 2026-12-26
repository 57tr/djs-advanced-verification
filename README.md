<p align="center">
  <img src="https://github.com/57tr/djs-advanced-verification/assets/96021196/a0ef7149-3b85-43ab-a816-2f9a60595ea1" alt="djs-advanced-verification">
</p>

<h1 align="center">djs-advanced-verification</h1>

<p align="center">An advanced captcha verification system for discord.js bots. Easy to use and adapt, it helps you to prevent raids and bots in your server.</p>

<p align="center">
  <a href="https://github.com/57tr/djs-advanced-verification/stargazers"><img src="https://img.shields.io/github/stars/57tr/djs-advanced-verification?style=for-the-badge" alt="Stars"></a>
  <a href="https://github.com/57tr"><img src="https://img.shields.io/github/followers/57tr?style=for-the-badge" alt="Followers"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/57tr/djs-advanced-verification?style=for-the-badge" alt="License"></a>
</p>

## Features

- Captcha image, different every time.
- The member writes the code in a form and gets the role automatically.
- Works in several servers at once, each one with its own role.
- Who leaves and comes back doesn't have to verify again.
- Everything works after restarting the bot.

## Preview

https://github.com/57tr/djs-advanced-verification/assets/96021196/9e2cda2a-a529-4c90-a2b1-1801d954409a

## Requirements

- [Node.js](https://nodejs.org) 20.19 or newer.
- A [MongoDB](https://www.mongodb.com) database.
- A [discord.js](https://discord.js.org) v14 bot that already loads its own commands and events. This is not a complete bot, it is a system to add to yours.

## Installation

**1.** Copy the `commands`, `events`, `schemas` and `utils` folders to the root directory of your bot.

**2.** Install the dependencies:

```bash
npm i discord.js@14 mongoose@9 captcha-canvas@3
```

The captcha is drawn with `skia-canvas`, which downloads its engine when it is installed. If your version of npm blocks install scripts and you see `Cannot find module '../skia.node'`, run this:

```bash
npm install-scripts approve skia-canvas
npm rebuild skia-canvas
```

**3.** Connect your bot to MongoDB, in your `index.js` or in your ready event:

```js
const { connect } = require('mongoose');

connect(process.env.MONGO_URI)
    .then(() => console.log('Successfully connected to MongoDB!'))
    .catch((error) => console.error('Error connecting to MongoDB!', error));
```

**4.** Restart the bot, register the slash commands and run `/setup`.

> [!IMPORTANT]
> Your handler has to call `execute(client, interaction)`. If yours passes the parameters in another order, change it in the commands and events. If you put the files in other folders, change the paths of the `require`.

## Commands

Only administrators can use it.

| Command | What it does |
| --- | --- |
| `/setup <channel> <role>` | Sends the verification panel to the channel and saves the role for verified members |

## Bot permissions

| Type | Needed |
| --- | --- |
| Permissions | `Manage Roles`, `View Channel`, `Send Messages`, `Embed Links` |
| Intents | `Guilds` |

The role of the bot has to be **above** the verified role, or Discord won't let it give it.

## Structure

| Folder | What it has |
| --- | --- |
| `commands/verification` | `/setup` |
| `events` | The verification buttons and the captcha form |
| `schemas` | What is saved in the database |
| `utils` | The captcha, the role and the error messages |

## Updating from v2

- Replace all the files and copy the new `utils` folder.
- Your settings are kept, you don't need to run `/setup` again.
- Verification is now saved **per server**. Before, a member verified in one server got the role in all the others without a captcha. Members who already have the role keep it.

## Contributing

Found a bug? [Open an issue](https://github.com/57tr/djs-advanced-verification/issues). If you want to contribute, fork the project, make your changes, check that `npm test` passes and create a pull request.

## License

[MIT](LICENSE) © [57tr](https://github.com/57tr)
