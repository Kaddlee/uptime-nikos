import { Bot } from "grammy";
import z from "zod";
import { eq, and, or } from "drizzle-orm";

import { db } from "./db";
import { monitors } from "./db/schema";

import { probe } from "./utils/probe";

const bot = new Bot(process.env.TELEGRAM_BOT_TOKEN);

bot.command("start", (ctx) => {
	ctx.reply(
		"👋 Привет! Отправь мне ссылку (например, /create https://domain.ru), и я начну следить за её доступностью. \nПолный список команд: /help",
	);
});

bot.command("help", (ctx) => {
	ctx.reply(`Доступные команды:
/create <url> - создать монитор
/list - список мониторов
/inspect <id/url>	- информация о мониторе
/remove <id/url> - удалить монитор
		`);
});

bot.command("create", async (ctx) => {
	const chatId = ctx.chat.id;
	const args = ctx.match.trim().split(/\s+/);

	const url = args[0];

	const validUrl = z.url().safeParse(url);

	if (!validUrl.success) {
		return ctx.reply(
			"Неверный формат ссылки. Ссылка должна быть https://domain.ru подобного формата",
		);
	}

	await db.insert(monitors).values({
		chatId: chatId,
		url: validUrl.data,
		status: "unknown",
	});

	await ctx.reply(`Монитор успешно добавлен: ${validUrl.data}`);
});

bot.command("list", async (ctx) => {
	const chatId = ctx.chat.id;

	const rows = await db.query.monitors.findMany({
		where: eq(monitors.chatId, chatId),
	});

	if (rows.length === 0) {
		return ctx.reply(
			"У вас нет мониторов. Добавьте его командой /create <url>",
		);
	}

	await ctx.reply(`Ваши мониторы:
${rows.map((monitor) => `${monitor.status === "up" ? `🟢` : `🔴`}[ID ${monitor.id}]: ${monitor.url} \n`).join("")}
		`);
});

bot.command("inspect", async (ctx) => {
	const chatId = ctx.chat.id;
	const args = ctx.match.trim().split(/\s+/);

	const idOrUrl = args[0];

	if (!idOrUrl) {
		return ctx.reply(
			"Неверный id или url монитора. Формат команды /inspect <id/url>",
		);
	}

	const row = await db.query.monitors.findFirst({
		where: and(
			eq(monitors.chatId, chatId),
			or(eq(monitors.id, parseInt(idOrUrl, 10)), eq(monitors.url, idOrUrl)),
		),
	});

	if (!row) {
		return ctx.reply("Монитор не найден. Проверьте id через /list");
	}

	await ctx.reply(`Информация о мониторе:
Id: ${row.id},
Url: ${row.url},
Cтатус: ${row.status},
Последняя проверка: ${row.lastChecked ? new Date(row.lastChecked) : "ожидается в течении минуты"}
		`);
});

bot.command("remove", async (ctx) => {
	const chatId = ctx.chat.id;
	const args = ctx.match.trim().split(/\s+/);

	const idOrUrl = args[0];

	if (!idOrUrl) {
		return ctx.reply(
			"Неверный id или url монитора. Формат команды /remove <id/url>",
		);
	}

	const [result] = await db
		.delete(monitors)
		.where(
			and(
				eq(monitors.chatId, chatId),
				or(eq(monitors.id, parseInt(idOrUrl, 10)), eq(monitors.url, idOrUrl)),
			),
		)
		.returning();

	if (!result) {
		return ctx.reply("Монитор не найден. Проверьте id через /list");
	}

	await ctx.reply(`Монитор c id ${result.id} успешно удалён`);
});

async function checkMonitors() {
	const allMonitors = await db.select().from(monitors);

	const probes = allMonitors.map(async (monitor) => {
		const newStatus = await probe(monitor);

		await db
			.update(monitors)
			.set({ status: newStatus, lastChecked: new Date() })
			.where(eq(monitors.id, monitor.id));

		if (monitor.status !== newStatus) {
			if (newStatus === "down") {
				await bot.api.sendMessage(
					monitor.chatId,
					`🔴 **ВНИМАНИЕ!**\nСайт ${monitor.url} недоступен!`,
					{ parse_mode: "Markdown" },
				);
			} else if (newStatus === "up" && monitor.status === "down") {
				await bot.api.sendMessage(
					monitor.chatId,
					`🟢 **Отлично!**\nСайт ${monitor.url} снова работает.`,
					{ parse_mode: "Markdown" },
				);
			}
		}
	});

	await Promise.allSettled(probes);
}

function main() {
	console.log("Проверка мониторов запущена!");
	setInterval(checkMonitors, 60 * 1000);

	bot.start({
		onStart: (botInfo) => {
			console.log(`Бот @${botInfo.username} запущен!`);
		},
	});
}

main();
