const assert = require('assert').strict
require('log-timestamp');
const { Bot } = require('node-telegram-bot-api');
const { run } = require('node-telegram-bot-api/node');
const { CronJob } = require('cron');

const token = process.env.TOKEN;
const groupChatId = process.env.CHAT_ID;

assert.ok(token, 'TOKEN env variable is required');
assert.ok(groupChatId, 'CHAT_ID env variable is required');

var lastDatePlayed;

const bot = new Bot(token);

bot.on('callback_query', async ctx => {
  const cq = ctx.callbackQuery;
  if (cq.data === 'snooze') {
    lastDatePlayed = getDate();
    console.log(`Snooze button clicked, last date played reset to ${lastDatePlayed}`);

    await ctx.answerCallbackQuery();
    // Editing the text without a reply_markup also removes the Snooze button.
    await bot.api.editMessageText({ chat_id: groupChatId, message_id: cq.message.message_id, text: 'Reminders snoozed for today.' });
  }
});

bot.hears(/Wordle (\d{1},)?\d{3}/, async ctx => {
  if (String(ctx.chat.id) !== String(groupChatId)) {
    console.log(`Received matching message on unexpected chat [ChatId: ${ctx.chat.id}]`);
    return;
  }

  lastDatePlayed = getDate();
  console.log(`Wordle score received, last date played reset to ${lastDatePlayed}`);
  await ctx.reply({ text: 'Well done! Reminders will resume tomorrow.', reply_parameters: { message_id: ctx.message.message_id } });
});

bot.catch((err, ctx) => {
  console.error(`Update ${ctx.update.update_id} failed:`, err);
});

// “At minute 0 past hour 0 and every hour from 12 through 23.”
const reminderJob = CronJob.from({
  cronTime: '0 0,12-23 * * *',
  onTick: () => processReminder(),
  start: true,
  timeZone: 'Europe/London',
  runOnInit: true,
});

async function processReminder() {
  if (lastDatePlayed !== getDate()) {
    try {
      await bot.api.sendMessage({ chat_id: groupChatId, text: 'Reminder! Confirm your Wordle score for today.', reply_markup: { inline_keyboard: [[ { text: 'Snooze For Today', callback_data: 'snooze' } ]] } });
      console.log('Reminder sent');
    } catch (err) {
      console.error('Reminder failed:', err);
    }
  }
};

function getDate() {
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/London' }));
  return `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, '0')}-${now.getDate().toString().padStart(2, '0')}`;
}

// Long-poll until SIGTERM/SIGINT, then stop the reminders so the process exits.
console.log('Connected telegram bot polling');
run(bot, { exitOnError: true }).finally(() => reminderJob.stop());
