// Opens a web page in the person's own browser. No shell, so nothing in an address can be read as a command.
import { spawn } from "node:child_process";

export function openPage(address: string) {
  const url = new URL(address);
  if (!["https:", "http:"].includes(url.protocol)) throw new Error("That is not a web address.");
  if (process.env.LAHLAH_NO_BROWSER) return;
  const [cmd, args] = process.platform === "darwin" ? ["open", [url.href]] : process.platform === "win32" ? ["rundll32", ["url.dll,FileProtocolHandler", url.href]] : ["xdg-open", [url.href]];
  spawn(cmd as string, args as string[], { detached: true, stdio: "ignore" }).on("error", () => undefined).unref();
}
