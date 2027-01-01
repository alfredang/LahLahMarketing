// The kinds of video a person can choose. The choice shapes all three agents' work: the ideas, the scene order, and
// every scene prompt, which has to open with the format's own words (`opens`), so the clip comes out as that kind of video.
export interface VideoFormat {
  id: string;
  name: string;
  /** Under the name in the picker. */
  about: string;
  /** The words each scene prompt carries right after its shape and length. Empty = the agents choose. */
  opens: string;
  /** What the Content agent has to propose. */
  ideas: string;
  /** How the Script agent lays out the scenes. */
  scenes: string;
  /** What every prompt of this format must and must not show. */
  look: string;
  /** Pictures to attach in the video tool, told to the person. */
  attach: string;
}

const PRODUCT = "Describe the product the same way in every prompt: shape, size, material and colour. Say that it must match the attached product picture. Ask for no readable lettering besides what is on that picture.";
const AI_PERSON = "The presenter is a fictional adult who is openly AI. The presenter never claims to have bought, used, tasted, smelled, worn or felt the product, and never says or hints that they are a real person. What the product is like is told as the brand's own words.";

export const FORMATS: VideoFormat[] = [
  { id: "auto", name: "Let the agents choose", about: "The kind the research favours", opens: "", ideas: "", scenes: "", look: "", attach: "" },
  {
    id: "influencer", name: "AI influencer", about: "A presenter talks to camera about it", opens: "AI influencer video, presenter talking to camera.",
    ideas: `Each idea is led by one AI influencer who speaks to the viewer. ${AI_PERSON} Say who the presenter is in the angle.`,
    scenes: "The presenter is in every scene. Scene 1: the presenter looks into the camera and says the hook. Middle scenes: the presenter shows the product in use or close up. Last scene: the presenter asks the viewer to do one thing. One of the spoken lines says that the presenter is AI.",
    look: `Eye-level, chest-up framing unless the scene shows the product. The presenter speaks one short line per scene, lips in sync. Say that the face, hair and clothes must match the attached presenter picture. ${PRODUCT} ${AI_PERSON}`,
    attach: "one picture of your presenter and one of your product",
  },
  {
    id: "product", name: "Product promotion", about: "The product is the star, close up", opens: "Product promotion video, the product is the hero of the shot.",
    ideas: "The product itself is the star of each idea. No presenter and no talking head; hands may appear. Each idea shows one reason to want the product, taken from the brief.",
    scenes: "Scene 1: the most striking close-up of the product. Middle scenes: one detail or one use at a time. Last scene: the whole product, still, with clear space for the offer. Words are a voice-over, not spoken on screen.",
    look: `${PRODUCT} Macro or close framing, slow controlled camera, clean background, light that shows the material.`,
    attach: "a clear picture of your product",
  },
  {
    id: "ugc", name: "Phone style (UGC)", about: "Looks filmed by hand on a phone", opens: "Phone-style video, handheld, as if filmed on a phone.",
    ideas: "Each idea looks like an ordinary person filmed it on a phone in a real place. It is made by the brand, so it must never pose as a customer's review or testimonial.",
    scenes: "Scene 1 starts in the middle of the action. Each scene is one unbroken handheld shot in an everyday place. The last scene turns to the viewer with one request.",
    look: `Slight hand shake, natural light, everyday room or street, no studio look, no slow motion. ${PRODUCT} Nobody says that they bought it or gives a review.`,
    attach: "a picture of your product",
  },
  {
    id: "unboxing", name: "Unboxing", about: "Open the box, show what is inside", opens: "Unboxing video, seen from above, two hands at work.",
    ideas: "Each idea opens a package and reveals what is inside, one thing at a time. Include only items that the brief names.",
    scenes: "Scene 1: the closed box and the first pull. Middle scenes: one item comes out at a time. Last scene: everything laid out, and the request.",
    look: `Top-down or over-the-shoulder view of two hands on a plain table, crisp paper and box sounds, no face. ${PRODUCT}`,
    attach: "a picture of your box and of your product",
  },
  {
    id: "howto", name: "How-to", about: "Teach one useful thing in steps", opens: "How-to video, one clear step per shot.",
    ideas: "Each idea teaches one small, useful thing that the viewer can do today. The product helps but is not the lesson.",
    scenes: "Scene 1: the finished result, or the mistake everyone makes. Middle scenes: one step each, in order. Last scene: the result again and the request. The on-screen words number the steps.",
    look: "Hands and objects are large in the frame, steady camera, each step is seen from start to end, plain background.",
    attach: "a picture of the things you use",
  },
  {
    id: "problem", name: "Problem and answer", about: "An annoying moment, then the fix", opens: "Problem and answer video, one person, one everyday moment.",
    ideas: "Each idea starts with a small everyday problem that the audience knows and ends with how the brand helps. Never promise a result that the brief does not give.",
    scenes: "Scene 1: the problem at its worst moment. Middle scenes: the turn, when the product or service comes in. Last scene: the same place, now calm, and the request.",
    look: `The same person, place and clothes before and after, so the change is clear. ${PRODUCT}`,
    attach: "a picture of your product or shop",
  },
  {
    id: "story", name: "Mini story", about: "A tiny drama with a twist", opens: "Short drama scene, cinematic.",
    ideas: "Each idea is a tiny story with fictional people: someone wants something, something is in the way, and the end turns it round. The brand belongs to the story and is not announced.",
    scenes: "Hook, build-up, tension, twist, in that order, joined when there are fewer scenes. The twist answers the question of the first scene. The request comes after the twist.",
    look: "Film look, one clear emotion per shot, faces readable on a phone, no narration over dialogue.",
    attach: "a picture of each character",
  },
  {
    id: "behind", name: "Behind the scenes", about: "How it is made, and who cares", opens: "Behind-the-scenes video, documentary look.",
    ideas: "Each idea shows how the product is made or the work before opening time. Show only steps that the brief gives or that are ordinary for this kind of business.",
    scenes: "Scene 1: a sound or a detail that makes the viewer wonder. Middle scenes: the work, step by step. Last scene: the finished thing and the request.",
    look: "Real workplace light, hands and tools, observing camera, natural sound in front.",
    attach: "a picture of your workplace and product",
  },
  {
    id: "event", name: "Event or offer", about: "A date, a place, a reason to come", opens: "Event invitation video, quick energetic shots.",
    ideas: "Each idea invites people to one event or offer. Use only the date, place, price and terms in the brief; when one is missing, say in the angle that the person has to add it.",
    scenes: "Scene 1: the moment people would hate to miss. Middle scenes: what they can do there. Last scene: clear space for the date and place, and the request. Put the date and place in the on-screen words, never in the prompt.",
    look: "Bright, moving camera, several fictional guests, no signs or posters with words.",
    attach: "a picture of your venue",
  },
];
export const formatOf = (id?: string): VideoFormat => FORMATS.find((f) => f.id === id) ?? FORMATS[0];
