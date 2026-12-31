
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

const activeQueues = new Map();

// ---------- VALORANT QUEUE ----------

function createQueueEmbed(host, players) {
    const slots = [];

    for (let i = 0; i < 5; i++) {
        if (players[i]) {
            slots.push(`${i + 1}. <@${players[i]}>`);
        } else {
            slots.push(`${i + 1}. Empty`);
        }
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

    if (
        content === "!queue" ||
        content === "!val" ||
        content === "!valo"
    ) {
        const channelId = message.channel.id;

        if (activeQueues.has(channelId)) {
            return message.reply(
                "⚠️ There is already an active queue in this channel."
            );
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
            players: [message.author.id],
            messageId: queueMessage.id
        });

        setTimeout(async () => {
            const queue = activeQueues.get(channelId);

            if (!queue) return;

            activeQueues.delete(channelId);

            if (queue.players.length >= 2) {
                await message.channel.send("🔥 Time to queue.");
            } else {
                try {
                    await queueMessage.delete();
                } catch (error) {
                    console.error("Could not delete queue message:", error);
                }

                await message.channel.send(
                    "❌ Queue failed. Not enough players joined."
                );
            }
        }, 5 * 60 * 1000);
    }
});

client.on("interactionCreate", async (interaction) => {
    if (!interaction.isButton()) return;

    const channelId = interaction.channel.id;
    const queue = activeQueues.get(channelId);

    if (!queue) {
        return interaction.reply({
            content: "Queue no longer exists.",
            ephemeral: true
        });
    }

    const players = queue.players;

    if (interaction.customId === "join") {
        if (players.includes(interaction.user.id)) {
            return interaction.reply({
                content: "You're already in the queue.",
                ephemeral: true
            });
        }

        if (players.length >= 5) {
            return interaction.reply({
                content: "Party is already full.",
                ephemeral: true
            });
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
    }

    if (interaction.customId === "leave") {
        const index = players.indexOf(interaction.user.id);

        if (index === -1) {
            return interaction.reply({
                content: "You're not in the queue.",
                ephemeral: true
            });
        }

        if (interaction.user.id === queue.host) {
            activeQueues.delete(channelId);

            await interaction.message.delete();

            return interaction.channel.send(
                "❌ Queue cancelled by the host."
            );
        }

        players.splice(index, 1);

        if (players.length === 0) {
            activeQueues.delete(channelId);

            await interaction.message.delete();

            return interaction.channel.send(
                "❌ Queue cancelled because nobody is left in the party."
            );
        }

        await interaction.update({
            embeds: [createQueueEmbed(queue.host, players)]
        });
    }

    if (interaction.customId === "cancel") {
        if (interaction.user.id !== queue.host) {
            return interaction.reply({
                content: "Only the host can cancel the queue.",
                ephemeral: true
            });
        }

        activeQueues.delete(channelId);

        await interaction.message.delete();

        return interaction.channel.send(
            "❌ Queue cancelled by the host."
        );
    }
});


// ---------- DAY, DATE AND TIME CHANNELS ----------

const DATE_CHANNEL_ID = "1567048907907670066";
const TIME_CHANNEL_ID = "1567050676528357476";

async function updateDateTimeChannels(client) {
    const dateChannel = client.channels.cache.get(DATE_CHANNEL_ID);
    const timeChannel = client.channels.cache.get(TIME_CHANNEL_ID);

    if (!dateChannel || !timeChannel) return;

    const now = new Date();

    const dateText = now.toLocaleDateString("en-US", {
        weekday: "long",
        month: "short",
        day: "numeric",
        timeZone: "Asia/Taipei"
    });

    const timeText = now.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
        timeZone: "Asia/Taipei"
    });

    await Promise.all([
        dateChannel.setName(`📅 ${dateText}`),
        timeChannel.setName(`🕒 ${timeText} CST`)
    ]).catch(console.error);
}


// ---------- YEARLY NEW YEAR ANNOUNCEMENT ----------

const NEW_YEAR_CHANNEL_ID = "1414951493743808555";
const MAX_TIMEOUT = 2147483647;

// Custom emojis
const E = {
    sparklePink: "<a:decor_sparklepink:795112683912822834>",
    pinkHearts: "<a:pinkhearts~1:826159968251281428>",

    H: "<a:LetterH_HC:834991753513140244>",
    A: "<a:LetterA_HC:834991844391780372>",
    P: "<a:LetterP_HC:834991662739619870>",
    Y: "<a:LetterY_HC:834991427665920001>",

    N: "<a:LetterN_HC:834991690543529994>",
    E: "<a:LetterE_HC:834991799944347648>",
    W: "<a:LetterW_HC:834991444803846184>",
    R: "<a:LetterR_HC:834991599045836850>",
    exclamation: "<a:Letter_Exclamation_HC:834991787953225738>",

    rainbowLove: "<a:rainbowLove:1235266332044296243>",
    Sippy: "<a:Sippy:1235266857368555602>",
    sparkleWhite: "<a:decorSparkleWhite:795109670075367483>",

    wing: "<:decor_wing:1357624998667485277>",
    sakura: "<:decor_sakura:1357624997115597013>",

    phoenix: "<:phoenix~1:948309110137450596>",
    raze: "<:raze:948309173987319848>",
    sage: "<:sage:948309234154602506>"
};

// Build the embed description with spaces between custom emojis.
const newYearDescription = [
    `˚๑・┈・・ ${E.sparklePink} ・・┈・ɞ・`,
    "",

    [
        E.H, E.A, E.P, E.P, E.Y,
        E.pinkHearts,
        E.N, E.E, E.W,
        E.pinkHearts,
        E.Y, E.E, E.A, E.R, E.exclamation
    ].join(" "),

    "",
    `${E.rainbowLove} !`,
    "",

    `╭ ${E.wing} .˚⋆ »»--❥ ${E.sakura} ${E.Sippy} ༄➶`,
    `${E.sparkleWhite} ⊹ ̟`,
    "In the drunken day, in the sober night",
    "May all of your bullets hit right",
    `- ${E.phoenix} ${E.raze} ${E.sage}`,
    `╰・${E.sparkleWhite} ₊˚ɞ`,
    "",
    `₊˚๑・┈・・ ${E.sparklePink} ・・┈・ɞ・`
].join("\n");


// Calculate the next announcement time in Taiwan.
function getNextNewYear() {
    const now = new Date();

    const currentYear = Number(
        new Intl.DateTimeFormat("en-US", {
            year: "numeric",
            timeZone: "Asia/Taipei"
        }).format(now)
    );

    // One-time special announcement for January 1, 2027, at 00:40.
    const special2027 = new Date("2027-01-01T00:40:00+08:00");

    if (currentYear === 2027 && now < special2027) {
        return special2027;
    }

    // Once the special time has passed, schedule the next New Year.
    // All subsequent announcements are at 00:00 Taiwan time.
    return new Date(
        `${currentYear + 1}-01-01T00:00:00+08:00`
    );
}


// Safely schedule long waits.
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


async function sendNewYearAnnouncement() {
    try {
        const channel = await client.channels.fetch(
            NEW_YEAR_CHANNEL_ID
        );

        if (!channel || !channel.isTextBased()) {
            throw new Error(
                "New Year announcement channel not found or not text-based."
            );
        }

        const embed = new EmbedBuilder()
            .setColor("#CCCCFF")
            .setDescription(newYearDescription);

        // Send the embed without mentioning or pinging everyone.
        await channel.send({
            embeds: [embed]
        });

        console.log("Happy New Year announcement sent successfully!");
    } catch (error) {
        console.error(
            "Failed to send New Year announcement:",
            error
        );
    } finally {
        // Schedule the next year, not the date that just passed.
        scheduleNextNewYear();
    }
}


function scheduleNextNewYear() {
    const target = getNextNewYear();

    const taipeiTime = target.toLocaleString("en-US", {
        timeZone: "Asia/Taipei",
        dateStyle: "full",
        timeStyle: "long"
    });

    console.log(
        `Next New Year announcement scheduled for ${taipeiTime}`
    );

    scheduleAt(target, sendNewYearAnnouncement);
}


// ---------- BOT READY ----------

client.once("clientReady", async () => {
    console.log(`Logged in as ${client.user.tag}`);

    client.user.setActivity("!queue | !val | !valo", {
        type: ActivityType.Listening
    });

    // Update date and time channels immediately.
    await updateDateTimeChannels(client);

    // Refresh date and time channels every five minutes.
    setInterval(() => {
        updateDateTimeChannels(client);
    }, 5 * 60 * 1000);

    // Schedule one New Year announcement.
    scheduleNextNewYear();
});

client.login(process.env.TOKEN);
