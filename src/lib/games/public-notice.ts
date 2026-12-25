export type PublicNoticeDisplay = {
  action: string | null;
  detail: string;
};

export function formatPublicNotice(notice: string): PublicNoticeDisplay {
  if (notice === "No one died during the night.")
    return { action: "No deaths", detail: "overnight" };
  if (notice === "The town gathers. Discussion begins.")
    return { action: "Discussion begins", detail: "" };
  if (notice === "The discussion timer ends. Nominations are now open.")
    return { action: "Nominations open", detail: "" };
  if (notice === "The Mayor's ability ends the game. Good wins.")
    return { action: "Good wins", detail: "Mayor ability" };

  let match = notice.match(/^(.+) died during the night\.$/);
  if (match) return { action: "Died", detail: `${match[1]} · overnight` };

  match = notice.match(
    /^(.+) was executed immediately after nominating (.+), the Virgin\.$/,
  );
  if (match)
    return {
      action: "Executed",
      detail: `${match[1]} · nominated ${match[2]} (Virgin)`,
    };

  match = notice.match(/^(.+) is executed with (\d+) votes\.$/);
  if (match)
    return { action: "Executed", detail: `${match[1]} · ${match[2]} votes` };

  match = notice.match(
    /^(.+) used the Slayer ability on (.+?)( and they died)?\.$/,
  );
  if (match)
    return {
      action: "Slayer used",
      detail: `${match[1]} → ${match[2]}${match[3] ? " · target died" : ""}`,
    };

  match = notice.match(/^(.+) nominated (.+)\.$/);
  if (match)
    return { action: "Nominated", detail: `${match[1]} → ${match[2]}` };

  match = notice.match(/^(.+) decided not to nominate today\.$/);
  if (match)
    return { action: "Passed", detail: `${match[1]} did not nominate` };

  match = notice.match(
    /^(.+) received (\d+) votes; (\d+) are needed to get on the block\.$/,
  );
  if (match)
    return {
      action: "Below threshold",
      detail: `${match[1]} · ${match[2]} of ${match[3]} votes`,
    };

  match = notice.match(
    /^The vote is tied at (\d+)\. No one is currently on the block\.$/,
  );
  if (match)
    return {
      action: "Vote tied",
      detail: `${match[1]} votes · no one on the block`,
    };

  match = notice.match(/^(.+) is on the block with (\d+) votes\.$/);
  if (match)
    return {
      action: "On the block",
      detail: `${match[1]} · ${match[2]} votes`,
    };

  match = notice.match(/^(.+) is already dead and cannot be executed\.$/);
  if (match)
    return { action: "No execution", detail: `${match[1]} is already dead` };

  match = notice.match(
    /^(.+) was on the block but is already dead; no execution occurs\.$/,
  );
  if (match)
    return { action: "No execution", detail: `${match[1]} is already dead` };

  if (notice === "No execution occurs because the leading vote was tied.")
    return { action: "No execution", detail: "leading vote tied" };
  if (notice === "No execution occurs today.")
    return { action: "No execution", detail: "today" };

  return { action: null, detail: notice };
}

export function splitPublicNotices(notices: string[]) {
  const dawn = Math.max(
    0,
    notices.indexOf("The town gathers. Discussion begins."),
  );
  return { night: notices.slice(0, dawn), day: notices.slice(dawn) };
}

export function getHeadlines(notices: string[], phase: string) {
  const { night, day } = splitPublicNotices(notices);
  return phase === "day"
    ? night.filter((notice) =>
        /died during the night\.$|returned to life overnight\.$/.test(notice),
      )
    : day.filter((notice) => /execut/.test(notice));
}
