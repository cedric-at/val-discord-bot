
require("dotenv").config();

const {
    Client,
    GatewayIntentBits,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ActivityType
} = require("discord.js");

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

// ==================================================
// CONFIGURATION
// ==================================================

const NEW_YEAR_CHANNEL_ID = "1414951493743808555";
const DATE_CHANNEL_ID = "1567048907907670066";
const TIME_CHANNEL_ID = "1567050676528357476";

const TIME_ZONE = "Asia/Taipei";
const MAX_TIMEOUT = 2147483647;

const activeQueues = new Map();

// ==================================================
// VALORANT QUEUE
// ==================================================

function createQueueEmbed(host, players) {
    const slots = [];

    for (let i = 0; i < 5; i++) {
        slots.push(
            players[i]
                ? `${i + 1}. <@${players[i]}>`
                : `${i + 1}. Empty`
        );
    }

    return new EmbedBuilder()
        .setColor("#7289da")
        .setTitle("🎮 Valorant Queue")
        .setDescription(
            `👑 Host
• <@${host}>

🎯 Party
${slots.join("\n")}

Players: ${players.length}/5`
        );
}

client.on("messageCreate", async (message) => {
    if (message.author.bot) return;

    const content = message.content.toLowerCase();

    if (!["!queue", "!val", "!valo"].includes(content)) {
        return;
    }

    const channelId = message.channel.id;

    if (activeQueues.has(channelId)) {
        await message.reply(
            "⚠️ There is already an active queue in this channel."
        );
        return;
    }

    const players = [message.author.id];

    const embed = createQueueEmbed(
        message.author.id,
        players
    );

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId("join")
            .setLabel("Join")
            .setStyle(ButtonStyle.Success),

        new ButtonBuilder()
            .setCustomId("leave")
            .setLabel("Leave")
            .setStyle(ButtonStyle.Danger),

        new ButtonBuilder()
            .setCustomId("cancel")
            .setLabel("Cancel")
            .setStyle(ButtonStyle.Secondary)
    );

    const queueMessage = await message.channel.send({
        embeds: [embed],
        components: [row]
    });

    activeQueues.set(channelId, {
        host: message.author.id,
        players,
        messageId: queueMessage.id,
        message: queueMessage
    });

    setTimeout(async () => {
        const queue = activeQueues.get(channelId);

        // Do not affect a newer queue in the same channel.
        if (!queue || queue.messageId !== queueMessage.id) {
            return;
        }

        activeQueues.delete(channelId);

        if (queue.players.length >= 2) {
            await message.channel.send("🔥 Time to queue!");
        } else {
            try {
                await queueMessage.delete();
            } catch (error) {
                console.error(
                    "Could not delete queue message:",
                    error
                );
            }

            await message.channel.send(
                "❌ Queue failed. Not enough players joined."
            );
        }
    }, 5 * 60 * 1000);
});

client.on("interactionCreate", async (interaction) => {
    if (!interaction.isButton()) return;

    const channelId = interaction.channelId;
    const queue = activeQueues.get(channelId);

    if (!queue) {
        await interaction.reply({
            content: "Queue no longer exists.",
            ephemeral: true
        });
        return;
    }

    const players = queue.players;

    if (interaction.customId === "join") {
        if (players.includes(interaction.user.id)) {
            await interaction.reply({
                content: "You're already in the queue.",
                ephemeral: true
            });
            return;
        }

        if (players.length >= 5) {
            await interaction.reply({
                content: "The party is already full.",
                ephemeral: true
            });
            return;
        }

        players.push(interaction.user.id);

        await interaction.update({
            embeds: [createQueueEmbed(queue.host, players)]
        });

        if (players.length === 5) {
            await interaction.channel.send(
                "🔥 Party is full! Time to queue."
            );
        }

        return;
    }

    if (interaction.customId === "leave") {
        const index = players.indexOf(interaction.user.id);

        if (index === -1) {
            await interaction.reply({
                content: "You're not in the queue.",
                ephemeral: true
            });
            return;
        }

        if (interaction.user.id === queue.host) {
            activeQueues.delete(channelId);
            await queue.message.delete();

            await interaction.channel.send(
                "❌ Queue cancelled by the host."
            );
            return;
        }

        players.splice(index, 1);

        if (players.length === 0) {
            activeQueues.delete(channelId);
            await queue.message.delete();

            await interaction.channel.send(
                "❌ Queue cancelled because nobody is left."
            );
            return;
        }

        await interaction.update({
            embeds: [createQueueEmbed(queue.host, players)]
        });

        return;
    }

    if (interaction.customId === "cancel") {
        if (interaction.user.id !== queue.host) {
            await interaction.reply({
                content: "Only the host can cancel the queue.",
                ephemeral: true
            });
            return;
        }

        activeQueues.delete(channelId);
        await queue.message.delete();

        await interaction.channel.send(
            "❌ Queue cancelled by the host."
        );
    }
});

// ==================================================
// DATE AND TIME CHANNELS
// ==================================================

async function updateDateTimeChannels() {
    try {
        const dateChannel = await client.channels.fetch(
            DATE_CHANNEL_ID
        );

        const timeChannel = await client.channels.fetch(
            TIME_CHANNEL_ID
        );

        const now = new Date();

        const dateText = now.toLocaleDateString("en-US", {
            weekday: "long",
            month: "short",
            day: "numeric",
            timeZone: TIME_ZONE
        });

        const timeText = now.toLocaleTimeString("en-US", {
            hour: "numeric",
            minute: "2-digit",
            hour12: true,
            timeZone: TIME_ZONE
        });

        if (dateChannel && dateChannel.isTextBased()) {
            await dateChannel.setName(`📅 ${dateText}`);
        }

        if (timeChannel && timeChannel.isTextBased()) {
            await timeChannel.setName(`🕒 ${timeText} CST`);
        }
    } catch (error) {
        console.error(
            "Failed to update date/time channels:",
            error
        );
    }
}

// ==================================================
// NEW YEAR ANNOUNCEMENT
// ==================================================

// Standard Unicode emojis work without custom emoji permissions.
const newYearDescription = [
    "✨ 🌸 ✨",

    "",

    "🎉 H A P P Y 💕 N E W 💕 Y E A R ❗",

    "",

    "🌈 💗",

    "",

    "╭ 🪽 ✨ 🌸 🥂",
    "🤍 ✨",
    "In the drunken day, in the sober night",
    "May all of your bullets hit right",
    "🔥 💥 💚",
    "╰ ✨ 🌸"
].join("\n");


// Calculate the next New Year announcement time.
function getNextNewYear() {
    const now = new Date();

    const currentYear = Number(
        new Intl.DateTimeFormat("en-US", {
            year: "numeric",
            timeZone: TIME_ZONE
        }).format(now)
    );

    // Special time for the 2027 announcement: 1:00 AM Taipei time.
    const special2027 = new Date(
        "2027-01-01T01:00:00+08:00"
    );

    if (currentYear === 2027 && now < special2027) {
        return special2027;
    }

    // From 2028 onward, announce at midnight every January 1.
    return new Date(
        `${currentYear + 1}-01-01T00:00:00+08:00`
    );
}


// Schedule long waits safely.
function scheduleAt(target, callback) {
    const remaining = target.getTime() - Date.now();

    if (remaining > MAX_TIMEOUT) {
        setTimeout(() => {
            scheduleAt(target, callback);
        }, MAX_TIMEOUT);

        return;
    }

    setTimeout(callback, Math.max(0, remaining));
}


// Send the announcement once, then schedule the next year.
async function sendNewYearAnnouncement() {
    try {
        const channel = await client.channels.fetch(
            NEW_YEAR_CHANNEL_ID
        );

        if (!channel || !channel.isTextBased()) {
            throw new Error(
                "New Year channel not found or not text-based."
            );
        }

        const embed = new EmbedBuilder()
            .setColor("#CCCCFF")
            .setDescription(newYearDescription);

        // No @everyone mention.
        await channel.send({
            embeds: [embed]
        });

        console.log("New Year announcement sent successfully!");
    } catch (error) {
        console.error(
            "Failed to send New Year announcement:",
            error
        );
    } finally {
        // Schedule the following year, not the same date again.
        scheduleNextNewYear();
    }
}


function scheduleNextNewYear() {
    const target = getNextNewYear();

    const taipeiTime = target.toLocaleString("en-US", {
        timeZone: TIME_ZONE,
        dateStyle: "full",
        timeStyle: "long"
    });

    console.log(
        `Next New Year announcement scheduled for ${taipeiTime}`
    );

    scheduleAt(target, sendNewYearAnnouncement);
}

// ==================================================
// BOT STARTUP
// ==================================================

client.once("clientReady", async () => {
    console.log(`Logged in as ${client.user.tag}`);

    client.user.setActivity("!queue | !val | !valo", {
        type: ActivityType.Listening
    });

    await updateDateTimeChannels();

    // Refresh the date and time channels every five minutes.
    setInterval(updateDateTimeChannels, 5 * 60 * 1000);

    // Schedule the New Year announcement.
    scheduleNextNewYear();
});

client.login(
    process.env.DISCORD_TOKEN ||
    process.env.DISCORD_BOT_TOKEN ||
    process.env.BOT_TOKEN ||
    process.env.TOKEN
);
