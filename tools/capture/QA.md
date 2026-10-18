# Capture tool QA

How close `capture.mjs` comes to each page it was tested on, and what it can't get right. Each frame was pasted into Figma, rendered 1:1 with `get_screenshot`, and compared with the page's `.png`. These are the public test sites (`screens/mui-dashboard.mjs`, `google-icons.mjs`, `tailwind.mjs`, `wikipedia.mjs`); re-run them after changing `capture.mjs`, and add the app's own sets once they've been compared the same way.

How to read the table:
- **Verdict** is how the frame looks at 1:1, at a glance, next to the screenshot.
- **Diff** is the mean per-pixel difference (0–255) between the page `.png` and the Figma render, now and in the round before. Live pages change between captures, so the second number is a rough guide.
- Each file is in `out/<site>/`: `<screen>.png` is the page, `<screen>.figma.png` is the Figma render.

Every pasted frame is editable. Text is TEXT layers, icons are vectors, and photos are image fills. Nothing is flattened.

| Site | Screen | Verdict | Diff | Main remaining differences |
|---|---|---|---|---|
| mui-dashboard | 1-dashboard | minor | 1.25 / 1.32 | Page Title cells in the data grid run to the column edge with no "…". The Brazil flag is square. The USA donut slice sits about 1px off. |
| mui-dashboard | 2-date-picker | minor | 1.70 / 1.72 | As 1-dashboard. The calendar matches. |
| mui-dashboard | 3-dark | minor | 1.34 / 1.36 | As 1-dashboard. |
| google-icons | 1-symbols-outlined | minor | 2.00 / 1.92 | Google Sans Flex text is about 3% narrower and lighter, so some lines wrap differently (converter limit, optical size). "Sort by" is still drawn full size. The V in the Material Design footer logo is missing. |
| google-icons | 2-symbols-sharp-filled | minor | 2.08 / 2.01 | As 1. Two FILL 1 icons (Space Dashboard and a house) have the outlined shape (fontkit limit). |
| google-icons | 3-icons-filled | minor | 2.81 / 2.77 | As 1. |
| google-icons | 4-icons-two-tone | minor | 2.68 / 2.63 | As 1. The Two Tone icons now draw, in both tones. |
| google-icons | 5-icon-detail | minor | 2.17 / 2.12 | As 1. The selected ring, the preview icon and the 2-line clamp now match. |
| tailwind | 1-home | noticeable | 7.36 / 7.49 | The hero headline wraps onto 3 lines where the page has 2 (Inter's optical size, a converter limit). The code sample's line numbers are missing (CSS counters). The 3D card isn't tilted. The hero is JS-driven, so it froze at a slightly different moment. This is the first time this frame landed in Figma. |
| tailwind | 2-docs | minor | 1.98 / 2.02 | The GitHub icon is a black square, because the converter loses the hole in the path. The book cover isn't tilted. ⌘K shows as "TK". The gutter hatching is missing. |
| tailwind | 3-search-open | noticeable | 3.61 / 3.68 | In the first three results, the highlighted word "gradient" shows only its "g". The result icons and "esc" are blank. The hero behind the backdrop wraps as in 1-home. This is the first time this frame landed in Figma. |
| wikipedia | 1-article | noticeable | 8.43 / 8.43 | Measured at 0.73x, because Figma renders at most 32,768px. The body text now matches. The references are still messy: citation lines overlap, and the lock and ↗ icons are missing. 中文, ★ and → are missing or wrong (no fallback font). Backlink letters and quote marks are missing (CSS counters and quotes). |
| wikipedia | 2-languages | minor | 3.26 / 3.48 | The language panel now shows. 中文 and the ★ marks are missing. The ToC chevrons and the "247 languages" chevron are missing. One text run that starts mid-line overlaps "larger star system" (converter limit). |
| wikipedia | 3-page-preview | minor | 3.76 / 3.93 | As 2-languages. The card's pointer notch is missing: it's clipped to a rectangle. |

The oral sets were pasted on 17 Oct 2026 and compared with `diff.py` on 18 Oct 2026. Diff is the mean from that run. The 19 screens checked by eye on 17 Oct keep that verdict; the rest are "close" where the mean is 3 or under with no 200px band over 12. "Close" is by the numbers only: faults like a lost icon circle or an empty dropdown barely move the mean, so read the last column. The faults that repeat most are listed in `plan.md`. Their frames are on RA-Work's Instructor and Student pages, named by their labels in each set's `flow`.

| Site | Screen | Verdict | Diff | Main remaining differences |
|---|---|---|---|---|
| oral-student | 0-no-link | indistinguishable | 0.6 | No visible differences; layout, fonts, monospace example link and disabled Go button all match. |
| oral-student | 1-invite | indistinguishable | 0.4 | No visible differences; the document icon, bullet list, help button and Start Assessment button all match. |
| oral-student | 1-invite-checking | close | 0.1 | The spinner is a full circle instead of a partial arc. |
| oral-student | 1-invite-closed | close | 0.1 | None visible. |
| oral-student | 1-invite-expired | close | 0.1 | None visible. |
| oral-student | 1-invite-failed | close | 0.2 | None visible. |
| oral-student | 1-invite-feedback | close | 0.3 | The document icon is redrawn with heavier strokes. |
| oral-student | 1-invite-invalid | close | 0.2 | None visible. |
| oral-student | 1-invite-no-token | close | 0.1 | None visible. |
| oral-student | 2-consent | minor | 0.6 | The two filled green check-circle icons beside the bullet points render only as tiny green slivers; the rest of the modal, overlay and camera icon match. |
| oral-student | 2-consent-not-saved | close | 0.9 | As 2-overview: the clock icon next to the estimated time is drawn as a broken arc. |
| oral-student | 2-device-check | noticeable | 0.6 | The Input device dropdown is empty in Figma: its 'Default microphone' text and chevron are missing, so it looks like a blank text field; everything else matches. |
| oral-student | 2-device-check-camera | close | 0.6 | As 2-device-check (the Input device dropdown is empty), and the ✓ after "Sound detected" is drawn as an "M". |
| oral-student | 2-device-check-no-camera | close | 0.7 | As 2-device-check-camera. |
| oral-student | 2-loading | close | 0.1 | The spinner is a full circle instead of a partial arc. |
| oral-student | 2-mic-denied | close | 0.4 | The alert icon loses its circle, leaving a broken "!". |
| oral-student | 2-mic-missing | close | 0.4 | As 2-mic-denied. |
| oral-student | 2-mic-requesting | close | 0.3 | None visible. |
| oral-student | 2-overview | minor | 0.7 | The clock icon next to 'Estimated total: ~4 min' renders as a broken arc fragment; everything else matches. |
| oral-student | 2-overview-proctored | close | 0.9 | As 2-overview. |
| oral-student | 2-overview-written | close | 0.9 | As 2-overview, and the first bullet wraps a word later. |
| oral-student | 3-answer-saved | close | 0.9 | As 3-ready-to-record. |
| oral-student | 3-camera-minimised | close | 0.4 | None visible; the countdown digits sit a pixel or two off. |
| oral-student | 3-draft-recovered | close | 0.5 | The info icon, the Submit check-circle and the timer's clock icon lose their circles. |
| oral-student | 3-help | noticeable | 18.4 | The question card, progress card, preparation timer and I'm Ready button paint on top of the help modal and outside the dim overlay; the help list loses its bullets; the webcam preview is a plain black box. |
| oral-student | 3-last-question | close | 0.9 | As 3-ready-to-record, and the answered check-circle loses its circle. |
| oral-student | 3-mic-starting | close | 0.3 | None visible; the timer digits sit a pixel or two off. |
| oral-student | 3-paused | close | 1.0 | As 3-recording (Resume and Stop icons). |
| oral-student | 3-question-oral | noticeable | 1.2 | The webcam preview in the bottom right is a plain black box (the page shows the green test-camera feed and timestamp), the checkmark and Next chevron icons render as fragments, and the timer shows 0:23 against the page's 0:24. |
| oral-student | 3-question-written | minor | 0.3 | Small stroked icons (the clock in the timer pill, the answered checkmark, the Submit Answer check-circle, and the Previous/Next chevrons) render as broken fragments, and the timer reads 9:53 against 9:54; layout and text match. |
| oral-student | 3-ready-to-record | close | 1.0 | The webcam preview is a plain black box, and the mic icon on Start Recording is drawn as fragments. |
| oral-student | 3-recorded | close | 1.4 | The webcam preview is a plain black box, the audio player is replaced by its fallback text "Your browser does not support audio playback.", and the Submit check-circle loses its circle. |
| oral-student | 3-recording | close | 1.1 | The webcam preview is a plain black box, and the Pause and Stop icons lose their circles. |
| oral-student | 3-saving | close | 1.2 | As 3-uploading. |
| oral-student | 3-timeout-offline | close | 1.1 | The Submit check-circle loses its circle, the warning triangle loses its "!", and the focused textarea's offset ring is a solid thick border. |
| oral-student | 3-timeout-recording | close | 1.0 | As 3-ready-to-record. |
| oral-student | 3-timeout-sent | close | 0.3 | As 3-timer-danger, and the warning triangle loses its "!". |
| oral-student | 3-timeout-skipped | close | 0.3 | The warning triangle loses its "!". |
| oral-student | 3-timer-critical | close | 0.3 | As 3-timer-danger. |
| oral-student | 3-timer-danger | close | 0.2 | As 3-timer-warning (clock and Next chevron). |
| oral-student | 3-timer-expired | close | 0.2 | As 3-timer-danger. |
| oral-student | 3-timer-warning | close | 0.3 | As 3-question-written: the clock icon is a broken arc, the Next chevron is a short dash, and the timer reads 0:43 against the page's 0:44. |
| oral-student | 3-upload-failed | close | 1.2 | As 3-recorded, and the alert icon loses its circle. |
| oral-student | 3-uploading | close | 1.3 | As 3-recorded, and the speaker icon is missing. |
| oral-student | 3-written-locked | close | 0.2 | The clock icon in the timer pill is drawn as a broken arc. |
| oral-student | 4-ready-to-submit | close | 0.0 | None visible. |
| oral-student | 4-results | minor | 0.7 | The score ring's arc is rotated about the wrong point, the info icon in the AI-generated notice and the three expand chevrons on the question rows render as broken fragments; the grade badge, text and layout match. |
| oral-student | 4-submit-confirm | close | 0.2 | The timer's clock icon behind the dialog is drawn as a broken arc. |
| oral-student | 4-submit-confirm-locked | close | 0.5 | The webcam preview is a plain black box, and the Submit check-circle loses its circle. |
| oral-student | 4-submit-failed | close | 0.3 | The alert icon loses its circle and the timer's clock icon is a broken arc. |
| oral-student | 4-submit-unanswered | close | 0.6 | As 4-submit-confirm-locked. |
| oral-student | 4-submitted | close | 0.1 | None visible. |
| oral-student | 5-evaluating | close | 0.2 | None visible. |
| oral-student | 5-not-released | close | 0.3 | The padlock icon is drawn as fragments: its body is missing. |
| oral-student | 5-not-submitted | close | 0.2 | None visible. |
| oral-student | 5-taking-longer | close | 0.3 | The clock icon is drawn as a broken arc. |
| oral-student | 6-no-results | close | 0.1 | None visible. |
| oral-student | 6-pdf-failed | close | 0.8 | The score ring's arc starts in the wrong place (rotated about the wrong point), and the error toast's icon loses its circle. |
| oral-student | 6-results-error | close | 0.0 | The alert icon loses its circle, leaving a broken "!", and the close X is thinner. |
| oral-student | 6-results-unmarked | close | 0.7 | The score ring's arc is rotated about the wrong point, so it pokes out of the ring at the top right, and the info icon loses its circle. |
| oral-student | 9-access-denied | close | 0.1 | As 9-not-open. |
| oral-student | 9-browser-unsupported | close | 0.3 | As 3-question-written: the clock icon is a broken arc and the Next chevron is a short dash. |
| oral-student | 9-camera-regrant | close | 1.0 | As 9-camera-revoked. |
| oral-student | 9-camera-revoked | close | 1.1 | The numbers of the "How to restore access" list are missing, the camera-off icon loses its circle (only the slash is left), and the focused Restore Camera button's offset ring is a solid thick border. |
| oral-student | 9-closed | close | 0.1 | As 9-not-open, and the error message wraps a word later. |
| oral-student | 9-crash | close | 0.2 | None visible. |
| oral-student | 9-crash-unsaved | close | 0.5 | None visible. |
| oral-student | 9-deadline-passed | close | 0.1 | As 9-closed. |
| oral-student | 9-no-questions | close | 0.0 | None visible. |
| oral-student | 9-not-found | close | 0.1 | As 9-not-open. |
| oral-student | 9-not-open | close | 0.1 | The alert icon loses its circle, leaving a broken "!", and the close X is thinner. |
| oral-student | 9-offline | close | 0.3 | As 3-question-written (clock icon, Next chevron, timer one second behind), and the offline banner's icon is drawn as fragments. |
| oral-student | 9-proctoring-degraded | close | 1.2 | As 9-proctoring-warning. |
| oral-student | 9-proctoring-warning | close | 1.2 | The webcam preview is a plain black box. |
| oral-instructor | 0-not-found | indistinguishable | 0.3 | No visible differences; only sub-pixel text antialiasing differs. |
| oral-instructor | 1-forgot-password | close | 0.2 | The ← before "Back to Sign In" is drawn as an "R". |
| oral-instructor | 1-reset-link-sent | close | 0.3 | As 1-forgot-password. |
| oral-instructor | 1-sign-in | indistinguishable | 0.1 | No visible differences; only sub-pixel text antialiasing differs. |
| oral-instructor | 1-sign-in-unavailable | close | 0.1 | As 1-sign-in-wrong. |
| oral-instructor | 1-sign-in-wrong | close | 0.1 | The circle of the alert icon is missing, leaving a broken "!", and the close X is thinner. |
| oral-instructor | 2-account-menu | close | 1.1 | The account menu paints under the "+ Create Assessment" and Refresh buttons, which show through it. |
| oral-instructor | 2-assessments | indistinguishable | 0.4 | No visible differences; only sub-pixel text antialiasing differs. |
| oral-instructor | 2-assessments-delete | close | 0.4 | None visible; only sub-pixel text antialiasing differs. |
| oral-instructor | 2-assessments-empty | close | 0.2 | None visible. |
| oral-instructor | 2-delete-failed | close | 0.4 | The alert icon loses its circle, leaving a broken "!", and the close X is thinner. |
| oral-instructor | 3-create | noticeable | 0.4 | All radio buttons (Student Access, Answer Mode, Assessment Type) are missing, the Display Deadline field lost its dd/mm/yyyy placeholder and calendar icon, and the bullet before 'Advanced settings' is gone. |
| oral-instructor | 3-create-custom | close | 0.5 | As 3-create (radio buttons and date placeholders missing), and the two heads-up warnings wrap a word later. |
| oral-instructor | 3-create-errors | close | 0.5 | As 3-create, and the focused Create Assessment button's offset ring is drawn as a solid thick border. |
| oral-instructor | 3-create-scheduled | close | 0.4 | As 3-create: the radio buttons and the dd/mm/yyyy placeholders of the four date fields are missing. |
| oral-instructor | 3-create-written | close | 0.4 | As 3-create: the radio buttons, the deadline's dd/mm/yyyy placeholder and its calendar icon are missing. |
| oral-instructor | 3-created | close | 0.8 | As 4-add-students (→ arrows missing, solid drop-zone border, redrawn upload icon), and the toast's check-circle loses its circle. |
| oral-instructor | 4-add-students | minor | 0.7 | The arrows in 'Settings → API Tokens' are missing, the CSV example shows '<=' where the page shows a ligature, the drop zone's dashed border is solid, and the upload icon is drawn slightly differently. |
| oral-instructor | 4-csv-drag | close | 0.9 | As 4-add-students: the dashed drop-zone border is solid, the → arrows are missing and the upload icon is redrawn. |
| oral-instructor | 4-csv-drag-wrong | close | 0.9 | As 4-csv-drag. |
| oral-instructor | 4-csv-error | close | 0.9 | As 4-add-students, and the error list's bullets are missing. |
| oral-instructor | 4-csv-preview | close | 0.8 | As 4-add-students. |
| oral-instructor | 4-csv-uploaded | close | 0.9 | The stepper and toast check-circles and the Note info icon lose their circles. |
| oral-instructor | 4-ed-failed | close | 0.7 | As 4-add-students. |
| oral-instructor | 4-ed-imported | close | 0.8 | As 4-add-students, and the "imported" toast's check-circle loses its circle. |
| oral-instructor | 5-brief-failed | close | 0.9 | The Note info icon loses its circle. |
| oral-instructor | 5-brief-saved | close | 0.9 | The stepper and toast check-circles and the Note info icon lose their circles. |
| oral-instructor | 5-brief-short | close | 1.3 | The Note info icon loses its circle, and the focused textarea's offset ring is drawn as a solid thick border. |
| oral-instructor | 5-generate-questions | minor | 1.2 | The stepper check marks are thin slashes, the Note info icon is broken, the brief text wraps one word later, and the textarea resize handle is missing. |
| oral-instructor | 5-generating | minor | 1.1 | The spinner is a full circle instead of a partial arc, the brief text wraps one word later, and the stepper check marks and Note info icon are malformed as on 5-generate-questions. |
| oral-instructor | 5-generation-done | close | 1.0 | The brief wraps a word later, the success icon loses its circle, and the ✓ before "Question generation completed successfully!" is missing. |
| oral-instructor | 5-generation-failed | close | 1.0 | The brief wraps a word later, and the alert and Note info icons lose their circles. |
| oral-instructor | 5-generation-partial | close | 1.0 | As 5-generation-done. |
| oral-instructor | 5-generation-queued | close | 1.1 | The brief wraps a word later, and the clock and Note info icons lose their circles. |
| oral-instructor | 5-no-brief | close | 0.8 | The Note info icon loses its circle. |
| oral-instructor | 5-question-add | close | 0.9 | As 5-question-editor, and the difficulty and type dropdowns are empty boxes with no text or chevron. |
| oral-instructor | 5-question-added | close | 1.2 | As 5-question-saved. |
| oral-instructor | 5-question-delete | close | 1.1 | As 5-question-editor. |
| oral-instructor | 5-question-deleted | close | 0.9 | As 5-question-saved. |
| oral-instructor | 5-question-edit-error | close | 0.7 | As 5-question-editor. |
| oral-instructor | 5-question-editing | close | 0.8 | As 5-question-editor. |
| oral-instructor | 5-question-editor | minor | 0.8 | The clock icons before each '180m' time are missing (it shows '180 m'), and the question text wraps slightly wider. |
| oral-instructor | 5-question-save-failed | close | 0.7 | As 5-question-editor, and the alert icon loses its circle. |
| oral-instructor | 5-question-saved | close | 1.0 | As 5-question-editor, and the toast's check-circle loses its circle. |
| oral-instructor | 5-questions-editable | close | 1.1 | As 5-question-editor: the clock icon before each "180m" is missing ("180 m") and question text wraps a word later. |
| oral-instructor | 5-questions-empty | close | 0.2 | None visible. |
| oral-instructor | 6-all-evaluated | close | 1.4 | As 6-monitor. |
| oral-instructor | 6-all-submitted | close | 1.5 | As 6-monitor. |
| oral-instructor | 6-evaluate-failed | close | 1.5 | As 6-monitor, and the error toast's icon loses its circle. |
| oral-instructor | 6-evaluating | close | 1.3 | As 6-monitor. |
| oral-instructor | 6-invite-modal | close | 1.6 | The email body textarea loses its blank lines, so the template runs together, and the focused Subject field's offset ring is a solid thick border. |
| oral-instructor | 6-invite-not-emailed | close | 1.4 | As 6-monitor. |
| oral-instructor | 6-invite-resent | close | 1.4 | As 6-monitor. |
| oral-instructor | 6-invites-failed | close | 1.3 | As 6-invite-modal: the email body loses its blank lines. |
| oral-instructor | 6-invites-partial | close | 1.4 | As 6-monitor. |
| oral-instructor | 6-invites-sent | close | 1.4 | As 6-monitor, and the toast's check-circle loses its circle. |
| oral-instructor | 6-link-copied | close | 1.4 | As 6-monitor. |
| oral-instructor | 6-monitor | noticeable | 1.3 | The 'All Status' dropdown is an empty grey box with no text or chevron, the search icon is distorted, the progress labels don't wrap ('4 / 4 answered100%'), the 'Not Started' pills are a different shape, and the stepper check marks are slashes. |
| oral-instructor | 6-monitor-empty | close | 0.8 | The All Status dropdown is an empty box and the search icon loses its circle. |
| oral-instructor | 6-monitor-no-match | close | 1.1 | The All Status dropdown is an empty box, the search icon loses its circle, and the focused search field's offset ring is a solid thick border. |
| oral-instructor | 6-reminder-failed | close | 1.4 | As 6-monitor, and the error toast's icon loses its circle. |
| oral-instructor | 6-reminder-sent | close | 1.4 | As 6-monitor. |
| oral-instructor | 6-resend-failed | close | 1.4 | As 6-monitor, and the error toast's icon loses its circle. |
| oral-instructor | 7-answer-open | close | 1.0 | As 7-student-result: the expand chevrons are tiny or malformed. |
| oral-instructor | 7-distribution | close | 1.3 | As 7-results: the "View" arrows are missing, scores have odd spacing ("19.8 /30") and the agreement note wraps a word later. |
| oral-instructor | 7-flagged | close | 1.3 | As 7-results. |
| oral-instructor | 7-footage-gaps | close | 0.5 | As 7-student-result: the chevrons are malformed and truncated question text cuts off a few characters earlier. |
| oral-instructor | 7-human-score | close | 1.0 | As 7-answer-open. |
| oral-instructor | 7-human-score-error | close | 1.0 | As 7-answer-open. |
| oral-instructor | 7-human-score-saved | close | 1.0 | As 7-answer-open. |
| oral-instructor | 7-no-footage | close | 0.5 | As 7-footage-gaps. |
| oral-instructor | 7-no-report | close | 1.1 | As 7-results. |
| oral-instructor | 7-no-results | close | 1.2 | None visible beyond sub-pixel text offsets in the stat cards. |
| oral-instructor | 7-override | close | 1.0 | As 7-answer-open. |
| oral-instructor | 7-override-error | close | 1.0 | As 7-answer-open. |
| oral-instructor | 7-override-failed | close | 1.0 | As 7-answer-open. |
| oral-instructor | 7-override-saved | close | 1.0 | As 7-answer-open. |
| oral-instructor | 7-pdf-failed | close | 1.4 | As 7-report-failed. |
| oral-instructor | 7-report-failed | close | 1.2 | As 7-results, and the error toast's icon loses its circle. |
| oral-instructor | 7-report-generated | close | 1.3 | As 7-results. |
| oral-instructor | 7-results | minor | 1.3 | The arrows after each 'View' link are missing, and the score text has odd spacing (e.g. '27.3 /30 (91 %)'). |
| oral-instructor | 7-student-result | minor | 0.5 | The expand chevrons on the question rows are tiny or malformed, and the truncated question text cuts off a few characters earlier. |
| oral-instructor | 7-student-result-error | close | 0.0 | The alert icon loses its circle, leaving a broken "!". |
| oral-instructor | 8-release-confirm | close | 1.5 | As 7-results. |
| oral-instructor | 8-release-failed | close | 1.4 | As 7-report-failed. |
| oral-instructor | 8-released | close | 1.4 | As 7-results. |
| oral-instructor | 8-released-warning | close | 1.4 | As 7-results. |
| oral-instructor | 9-assessment-error | close | 0.0 | The alert icon loses its circle, leaving a broken "!". |
| oral-instructor | 9-crash | close | 0.1 | None visible. |
| oral-instructor | 9-list-error | close | 0.2 | As 2-delete-failed: the alert icon loses its circle and the close X is thinner. |
| oral-instructor | 9-offline | close | 0.4 | The offline banner's icon is drawn as fragments. |
| oral-instructor | 9-role-failed | close | 1.0 | As 9-role-granted. |
| oral-instructor | 9-role-granted | close | 1.0 | None visible; only sub-pixel text offsets in the user rows. |
| oral-instructor | 9-settings | close | 0.9 | None visible; only sub-pixel text offsets in the user rows. |
| oral-instructor | 9-settings-empty | close | 0.5 | The dialog's close X is drawn thinner. |
| oral-instructor | 9-settings-error | close | 0.5 | As 9-settings-empty. |
| oral-instructor | 9-settings-loading | close | 0.5 | The spinner is a full circle instead of a partial arc, and the close X is thinner. |

## Known limits

These can't be fixed in `capture.mjs`, or weren't this round.

- **Auto-layout text sits up to 0.5px off.** Figma lays out the children of auto-layout frames itself on paste and puts some on half pixels, so their text can't be moved. Seen in table cells and chips.
- **Multi-line text.** Lines after the first follow the payload's line spacing, so each can land up to 0.5px from Chrome's rounded position.
- **Line breaks.** The converter wraps text in its box plus 2–3px, so a line up to 3px too long for Chrome still fits. A title Chrome wraps onto two lines can be one line, clipped, and paragraphs can break a word later. Fixing this means taking Chrome's own line breaks.
- **Tabular numbers.** The converter lays digits out at their own widths and ignores `font-variant-numeric: tabular-nums`, so right-aligned counts come out narrower and up to 5px off.
- **Text that starts mid-line and wraps.** The converter can split it in the wrong place, so part of it lands over the start of the line. Seen on Wikipedia 2 and 3 ("larger star system") and in the references on 1. Fixing this means placing every glyph from the browser's own layout.
- **One font per text layer.** Characters the font lacks get no fallback: 中文, ★ and → on Wikipedia, ⌘ on Tailwind. They're drawn as the first glyph the converter drew, or left out.
- **Variable-font optical size.** The converter lays text out in a fixed instance: Google Sans Flex at opsz 18, and Inter's text cut. Chrome picks the optical size from the font size, so at display sizes the text is wider or narrower than on the page. Seen on the Tailwind hero and the Google Fonts body text.
- **Transforms.**
  - Rotated elements that have children are drawn unrotated at their enlarged box (Tailwind's book cover and 3D card). A rotated icon button is worse: its unrotated icon is also squeezed into the rotated box.
  - Scales on elements that hold images or SVG aren't redrawn ("Sort by" on Google Fonts is inside an element that holds an SVG).
- **CSS generated content.** `counter()`, `open-quote` and `close-quote` can't be read from the page. So code line numbers (Tailwind), backlink letters and quote marks (Wikipedia) are missing. `header::after` on Wikipedia moves the layout when copied, so it's left out.
- **Masks.**
  - Masks made of several layers, and radial masks, are left out. Figma masks take one layer. A glow made of a 9-layer `::before` mask comes out as a thin line or not at all.
  - An SVG `mask=` is dropped, on a path (the V in the Google Fonts footer logo) or a `<foreignObject>` (masked progress rings come out as squares of gradient; a set's `before` can redraw them as plain circles).
- **Figma can't draw these:**
  - tiled or repeating gradients (MUI LinearProgress buffer dots, the Tailwind gutter hatching);
  - `hue-rotate`, `brightness` and `saturate` filters on anything but images and SVG shapes;
  - large blurs with negative spread, which Figma draws a little darker (MUI elevation 16 and 24);
  - slivers under a pixel wide, which Chrome antialiases into a visible edge (the 1px ends of progress bars).

  Animations are captured as one frozen frame.
- **Native browser parts** such as the resize grip of a `resize`-able box have no layer.
- **Vector holes.** The converter's vector network loses the hole in some paths (the Tailwind GitHub icon).
- **FILL 1 Material Symbols.** fontkit ignores the substitution that swaps in the filled glyph shapes, so two icons on Google Fonts 2 have the outlined shape.
- **Ellipsis in the MUI data grid.** Page Title cells run to the column edge without "…" (mui-dashboard). Also on Tailwind 3, where the first three highlights show only their "g": the layers hold all 8 glyphs, so Figma is clipping them. The cause isn't known yet.
- **Truncated text** is laid out again by Figma with its own truncation, sometimes as soon as it's pasted. So a cell can end a letter or two later than on the page, and a clamped paragraph's "…" follows Figma's line breaks.
- **Text without derived glyph data** makes Figma silently reject the whole paste. No payload this round had any.
- **Renders taller than 32,768px** come back scaled down. `get_screenshot` rendered Wikipedia 1-article at 1051x32768, not 1440x44928, so it was compared at 0.73x.
- **Pastes can take over 2 minutes to appear.** A 13MB paste of 32 frames took that long this round. Poll for at least 3 minutes before you decide a paste failed. When you look for new frames, compare by exact name or against the list of ids that were already there. New ids share the old ones' prefix, and that's how pastes this round were wrongly counted as failed. One paste really was lost: it came straight after a `use_figma` call. In the second pass, the first paste of each new site was lost too, and the second landed within a minute. The final batch of 14 frames, pasted 20 seconds after the last `use_figma` call, landed within 2 minutes.
