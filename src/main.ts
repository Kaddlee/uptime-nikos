import { Bot } from "grammy";

const bot = new Bot(process.env.TELEGRAM_BOT_TOKEN);

bot.command("start", (ctx) => {
	ctx.reply("👋 Привет! Похоже всё работает корректно");
	console.log("Выполнена команда /start");
});

bot.start({
	onStart: (botInfo) => {
		console.log(`Бот @${botInfo.username} запущен!`);
	},
});
