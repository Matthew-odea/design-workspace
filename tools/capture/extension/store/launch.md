# Launch posts

Drafts for Matt to post himself (18 Nov 2026); none is posted. The reasons given for building it are a guess from
this repo's history: change them to his own. Each place's rules, as read that day, are under its
draft. Firefox is still waiting on Mozilla's review, so the drafts say Chrome; add the Firefox link once it's live
(https://addons.mozilla.org/en-US/firefox/addon/lofting/).

## Hacker News (Show HN)

Rules (https://news.ycombinator.com/showhn.html): the title starts with "Show HN", people must be able to try it without
signing up, say how and why you built it, be there to answer, and don't ask anyone to upvote.

**Title:** Show HN: Lofting – copy any web page into Figma as editable layers

**Link:** https://lofting.dev

**First comment:**

> I built this to get our own app's screens into Figma without redrawing them. Click the button in Chrome, wait for the tick,
> then Cmd+V in Figma and you get frames, real text, pictures and icons, named after the page's components where it
> can tell (MUI's buttons come out as "Button / contained").
>
> It takes the whole page, including panels that scroll inside the page, and works on pages behind a login because it
> reads the tab you're already looking at. Nothing goes to a server; the copy is built in your browser and put on your
> clipboard.
>
> How it works: it walks the page's layout and computed styles and writes a copy in Figma's own clipboard format. It
> uses Chrome's debugger to enlarge the viewport for scrolling panels and to screenshot things it can't rebuild
> (masked pictures), so Chrome shows a "started debugging this browser" bar while it runs.
>
> Rough edges: the page is changed while it's captured, so you reload it after. Figma has its own capture extension
> now, which I compare on the home page.
>
> Free, no account. Firefox is in Mozilla's review. Happy to answer anything.

## r/FigmaDesign

Rules (read on the subreddit's rules page): free tools are allowed; self-promotion over 10% of your posts across
Reddit counts as spam; every post needs a flair; nothing paid that you own.

**Title:** I made a free Chrome extension that copies any web page into Figma as editable layers

**Body:**

> its 2026 - design should be as easy as code. the other tools for this were clunky or paid, so I made one.
>
> click the button on any page (logged-in ones too), wait for the tick, cmd+v in figma. you get frames, editable text,
> images and icons, and layers named after the components (MUI, shadcn/ui, Ant, Bootstrap, Mantine, Chakra) where it
> can tell. it takes the whole page, including panels that scroll inside it.
>
> free, no account, nothing leaves your browser. https://lofting.dev
>
> would love to know what breaks

## Figma Community forum

Not checked: which category takes tools like this, and its rules. Look for a "Share your work" or "Resources"
category at https://forum.figma.com before posting. The r/FigmaDesign body works there as is.

## Product Hunt

Not checked: Product Hunt's current launch rules. It needs a maker account, a gallery of pictures (the store
screenshots and `og.png` will do) and a launch day.

**Name:** Lofting

**Tagline (60 characters at most):** Copy any web page into Figma as editable layers

**Description (260 characters at most):**

> Click the button on any page, logged in or not, then paste into Figma. You get frames, editable text, pictures and
> icons, named after the page's components. Whole page, scrolling panels included. Free, no account, and nothing
> leaves your browser.
