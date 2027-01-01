# LahLah Marketing

**Type a topic. Agents find what is already working, pitch three videos and write every scene. You approve, film and schedule.**

![Version](https://img.shields.io/github/v/release/alfredang/LahLahMarketing?label=latest%20version&color=E8743B)
![Mac and Windows](https://img.shields.io/badge/Mac_and_Windows-desktop_app-1C1B19)
![Licence](https://img.shields.io/github/license/alfredang/LahLahMarketing?color=6B6961)

LahLah Marketing is a Mac and Windows app for people who have to post a video this week and have no video team. The whole job is one picture: eight steps in a row, and the orange one is where it stands.

![The flow of a campaign, with three ideas waiting for approval](docs-images/approve.png)

## Download

[![Download for Mac (Apple silicon)](https://img.shields.io/badge/Download_for_Mac-Apple_silicon-111111?style=for-the-badge&logo=apple&logoColor=white)](https://github.com/alfredang/LahLahMarketing/releases/latest/download/LahLahMarketing_aarch64.dmg)
[![Download for Mac (Intel)](https://img.shields.io/badge/Download_for_Mac-Intel-555555?style=for-the-badge&logo=apple&logoColor=white)](https://github.com/alfredang/LahLahMarketing/releases/latest/download/LahLahMarketing_x64.dmg)
[![Download for Windows](https://img.shields.io/badge/Download_for_Windows-10_%2F_11-0078D4?style=for-the-badge)](https://github.com/alfredang/LahLahMarketing/releases/latest/download/LahLahMarketing_x64-setup.exe)

The installers are not signed yet, so your computer asks once:

- **Mac** (macOS 13 or newer): drag the app to Applications, open it, close the warning, then go to **System Settings > Privacy & Security** and press **Open Anyway**.
- **Windows** 10 or 11: if *"Windows protected your PC"* appears, press **More info**, then **Run anyway**.

After that the app updates itself. It fetches a new version quietly and shows **Restart to update**. It never restarts on its own. The version you have is at the bottom left.

It works with two more LahLah apps:

| | What it does | Get it |
|---|---|---|
| **LahLah Video** | Edits the clips your agents planned. Mac and Windows | [Download](https://github.com/alfredang/LahLahVideo/releases/latest) |
| **LahLah Post** | Holds your channels, posts on time, gives the links back. In the browser | [lahlahpost.tertiaryinfotech.com](https://lahlahpost.tertiaryinfotech.com) |

## One topic, eight steps

| | Who | What happens |
|---|---|---|
| **Topic** | You | One line, such as *an AI influencer launches a new perfume*, and the kind of video you want. Add your brand and audience once; the app remembers them |
| **Research** | Agent | Searches for videos on the topic, checks that each link exists, and lists what to borrow. View counts appear only where a page gave one |
| **Content** | Agent | Pitches three videos: the first two seconds, the story, and why it suits your audience |
| **Approval** | You | Pick one, change it, or send all three back with a comment. Turn on **Auto approve** and the agent's favourite goes ahead without you |
| **Script** | Agent | Writes the words, a caption per channel, and one prompt per scene with the same people and place described in full each time |
| **Film** | You or the app | Copy the prompts to Meta Muse or Gemini, or connect Higgsfield or Kling and film from here |
| **LahLah Video** | You | The clips open on a timeline in story order, with your words as subtitles. Export comes straight back |
| **LahLah Post** | The app | Pick a time or the next free slot. When the post is live, the YouTube, TikTok and Instagram links appear |

![Scene prompts ready for Meta Muse](docs-images/film.png)

![Scheduling the finished video](docs-images/schedule.png)

## Pick the kind of video first

Ten choices sit under the topic box, and the agents hold to the one you press. The ideas, the order of the scenes and every film prompt follow it.

![Choosing the kind of video on a new campaign](docs-images/formats.png)

| Kind | What you get |
|---|---|
| **Let the agents choose** | The kind the research favours |
| **AI influencer** | One presenter who talks to the camera in every scene, and says they are AI |
| **Product promotion** | The product fills the frame; no presenter |
| **Phone style (UGC)** | Handheld, as if filmed on a phone. Never passed off as a customer's review |
| **Unboxing** | The box opens, and what is inside comes out |
| **How-to** | One useful thing, step by step |
| **Problem and answer** | An annoying moment, then the fix |
| **Mini story** | A tiny drama with a turn |
| **Behind the scenes** | How it is made, and who makes it |
| **Event or offer** | A date, a place and a reason to come. Only facts from your brief |

Change your mind later under **Topic**: the agents pitch again from the same research. The Film step tells you which pictures to attach to each prompt, such as one of your presenter and one of your product.

## Who does the thinking

Open **Connections** and choose one.

| | How it connects | Searches the web |
|---|---|---|
| **ChatGPT subscription** | Sign in with your OpenAI account. Install the [ChatGPT desktop app](https://chatgpt.com/download/) first | Yes |
| **Claude subscription** | Sign in with your Claude account. Install the [Claude desktop app](https://claude.com/download) first | Yes |
| **MiniMax subscription** | The key that comes with your plan. MiniMax offers no browser sign-in to other apps | No |
| **DeepSeek, Kimi, Gemini, GLM, OpenRouter, OpenAI, Claude API** | Your own API key | No |

LahLah Marketing uses the sign-in program inside those desktop apps, so there is nothing to type in a terminal. On Windows this has not been tried with the real desktop apps yet: if no Sign in button appears, use a key.

A writer that cannot search works from YouTube results, when YouTube is connected in LahLah Post, or from links you paste under **Videos you already like**.

## Where the scenes are filmed

**Meta Muse is the default**, and needs no key: copy a prompt, paste it in Muse, save the clip and drop it on its scene. The Gemini app works the same way, and so does your own camera.

Higgsfield and Kling connect with your own account over MCP. Eleven more sites, such as Runway, Luma and MiniMax, take an API key. **Nothing is filmed with credits until you have seen the price and said yes to it.** When a site names no price, the app says so and asks anyway.

## What was tested, and what was not

State on 2 January 2027, version 1.1.1:

- **Run for real:** research, ideas and scripts with the ChatGPT and the Claude subscription, and the AI influencer and Product promotion kinds from topic to scene prompts; Meta Muse clips added by hand; sign-in, upload, schedule, move and cancel against LahLah Post's own code on a test server.
- **Tested against stand-ins:** the other eight kinds of video; opening clips in LahLah Video and bringing the export back.
- **Not run with a real account yet:** filming through Higgsfield, Kling or the API-key sites, and the writers that use a key. They follow each company's documentation. Try one short scene first.

## On your phone

The `ios/` and `android/` folders hold a small companion app that follows your posts: what is scheduled, what is going out, and the live links.

## Your files and keys

Each campaign is a folder in `LahLah Marketing` in your home folder, with the clips and a plain `campaign.json`. A deleted campaign moves to **Deleted campaigns** there.

Keys and sign-ins stay on your computer in files only you can read (`~/.config/lahlah-marketing`, or `%APPDATA%\lahlah-marketing` on Windows). The app's server answers this computer only.

## Run it from source

You need [Node.js 22 or newer](https://nodejs.org).

```bash
git clone https://github.com/alfredang/LahLahMarketing.git
cd LahLahMarketing
npm install
npm start
```

Open <http://localhost:4757>.

| Command | What it does |
|---|---|
| `npm test` | The flow, the price check, the sign-in, scheduling and key handling, with stand-ins for every outside service |
| `npm run build` then `npm run serve` | Builds the page once and serves it |
| `npm run desktop:build` | The desktop app. Needs [Rust](https://rustup.rs) and [Bun](https://bun.sh) |

A tag such as `v1.1.1` builds all three installers on GitHub, installs and starts each one on a clean machine, proves that an older copy updates itself, and only then publishes.

## Licence

See [LICENSE](LICENSE). Made by [Tertiary Infotech Academy](https://www.tertiarycourses.com.sg) as the companion app for the course *Agentic AI and AI Agents for Video Inbound Marketing* (TGS-2023036657).
