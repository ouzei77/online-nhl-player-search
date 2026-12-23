// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import PlayerPage from "../app/routes/player";
import { RECORDED_ON, askWorker, nhlServers } from "./nhl-servers";

/** What the page asked the Worker, and a way to hold answers back. */
let asked: string[];
let holdBack: (path: string) => Promise<unknown> | undefined;
let photos: "arrive" | "never arrive";
let alerts: string[];

beforeEach(() => {
	vi.useFakeTimers({ toFake: ["Date"], now: RECORDED_ON });
	asked = [];
	holdBack = () => undefined;
	photos = "arrive";
	alerts = [];
	vi.stubGlobal("alert", (message: string) => alerts.push(message));
	vi.stubGlobal("fetch", async (input: string) => {
		if (!input.startsWith("/nhl/")) return nhlServers(new URL(input));
		asked.push(input);
		await holdBack(input);
		return askWorker(input);
	});
	Element.prototype.scrollIntoView = () => {}; // jsdom has no layout to scroll
	// jsdom doesn't load images, so say here whether they arrive
	vi.stubGlobal("Image", class {
		onload?: () => void;
		set src(_url: string) {
			if (photos === "arrive") setTimeout(() => this.onload?.());
		}
	});
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

const openPage = () => render(<PlayerPage />);
const nameField = () => screen.getByPlaceholderText("Player name") as HTMLInputElement;
const searchButton = () => screen.getByRole("button", { name: /^(Search|\.\.\.)$/ });
/** The computer layout's statistics; the phone's copy is on the back of the card. */
const statistics = () => within(document.querySelector<HTMLElement>(".stats-panel-desktop")!);
const rows = () => statistics().getAllByRole("row").map((row) => within(row).queryAllByRole("cell").map((c) => c.textContent)).filter((r) => r.length);
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

async function choose(typed: string, fullName: string) {
	await userEvent.clear(nameField());
	await userEvent.type(nameField(), typed);
	await userEvent.click(await screen.findByText(fullName));
	await waitFor(() => expect(statistics().getByText("Last 5 Seasons")).toBeTruthy());
}

describe("looking up a player", () => {
	test("typing suggests players, and choosing one shows their statistics", async () => {
		openPage();
		await choose("rantanen", "Mikko Rantanen");

		expect(nameField().value).toBe("Mikko Rantanen");
		expect(screen.getByText("Dallas Stars")).toBeTruthy();
		expect(screen.getByText("#96")).toBeTruthy();
		expect(rows()).toEqual([
			["34", "17", "25", "42", "12"],
			["750", "333", "491", "824", "103"],
		]);
	});

	test("the seasons open under the career numbers", async () => {
		openPage();
		await choose("rantanen", "Mikko Rantanen");
		await userEvent.click(statistics().getByText("Last 5 Seasons"));

		expect(rows().slice(6, 8)).toEqual([
			["24-25COL/CAR/DAL", "Regular Season", "82", "32", "56", "88", "13"],
			["Playoffs", "18", "9", "13", "22", "-3"],
		]);
		expect(rows()[3]).toEqual(["Playoffs", "-", "-", "-", "-", "-"]);
	});

	test("a goalie gets a goalie's columns", async () => {
		openPage();
		await choose("blackwood", "Mackenzie Blackwood");

		expect(statistics().getAllByRole("columnheader").slice(0, 5).map((h) => h.textContent)).toEqual(["GP", "W", "SO", "SV %", "GAA"]);
		await userEvent.click(statistics().getByText("Last 5 Seasons"));
		expect(rows()[6]).toEqual(["24-25SJS/COL", "Regular Season", "56", "28", "4", "91.2%", "2.55"]);
	});

	test("the Search button goes straight to a player who is the only match", async () => {
		openPage();
		await userEvent.type(nameField(), "stutzle");
		await userEvent.click(searchButton());

		await waitFor(() => expect(asked).toContain("/nhl/player-data?playerId=8482116"));
	});

	test("arrow keys and Enter choose a suggestion", async () => {
		openPage();
		await userEvent.type(nameField(), "hughes");
		await screen.findByText("Quinn Hughes");
		await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");

		expect(nameField().value).toBe("T.J. Hughes");
	});

	test("nobody found, or a name that can't be one, is said out loud", async () => {
		openPage();
		await userEvent.type(nameField(), "gretzky{Enter}");
		await waitFor(() => expect(alerts).toEqual(["No players found matching your search."]));

		await userEvent.clear(nameField());
		await userEvent.type(nameField(), "99{Enter}");
		expect(alerts[1]).toMatch(/must contain only letters/);
	});
});

describe("when things are slow or missing", () => {
	test("pressing Search while suggestions are still loading isn't lost", async () => {
		let arrive = () => {};
		holdBack = () => (asked.length === 1 ? new Promise<void>((done) => (arrive = done)) : undefined);
		openPage();
		await userEvent.type(nameField(), "rantanen");
		await waitFor(() => expect(asked).toHaveLength(1));

		await userEvent.click(searchButton());
		arrive();

		await waitFor(() => expect(nameField().value).toBe("Mikko Rantanen"));
	});

	test("late suggestions for an earlier text don't replace the newer ones", async () => {
		holdBack = (path) => (path.endsWith("smith") ? pause(600) : undefined);
		openPage();
		await userEvent.type(nameField(), "smith");
		await waitFor(() => expect(asked).toHaveLength(1));
		await userEvent.clear(nameField());
		await userEvent.type(nameField(), "hughes");
		await screen.findByText("Quinn Hughes");
		await pause(500);

		expect(screen.queryByText("Will Smith")).toBeNull();
		expect(screen.getByText("Quinn Hughes")).toBeTruthy();
	});

	test("statistics appear even if the photo never does", async () => {
		photos = "never arrive";
		openPage();
		await userEvent.type(nameField(), "rantanen");
		await userEvent.click(await screen.findByText("Mikko Rantanen"));

		await waitFor(() => expect(rows()[0]).toEqual(["34", "17", "25", "42", "12"]), { timeout: 3000 });
		expect(screen.queryByText("Loading...")).toBeNull();
	});

	test("one missing team logo doesn't hide the next player's", async () => {
		openPage();
		await choose("rantanen", "Mikko Rantanen");
		fireEvent.error(screen.getByAltText("Dallas Stars"));
		await choose("clayton keller", "Clayton Keller");

		expect(screen.getByAltText("Utah Mammoth").style.display).not.toBe("none");
	});
});
