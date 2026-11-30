import type { Monitor } from "../db/schema";

export async function probe(monitor: Monitor): Promise<string> {
	let status: "up" | "down" = "down";

	try {
		const response = await fetch(monitor.url, {
			method: "GET",
			signal: AbortSignal.timeout(5000),
		});

		if (response.status < 500) {
			status = "up";
		}

		return status;
	} catch {
		return status;
	}
}
