# Product audit, December 2026

What we found by using the site as a student would, and what to do about it. We tried every page, filter and sort on a computer and a phone, ran about 60 searches students might type, and compared the answers with the data. 123 public programs.

## The 10 biggest problems

| # | Problem | Evidence | Status |
|---|---|---|---|
| 1 | Search missed everyday words | "welder", "mechanic", "hair" and "chef" found nothing. "electrician" found 3 of 13 | Fixed |
| 2 | Search matched parts of words | "it" found 87 programs, "car" 79, "ai" 88 | Fixed |
| 3 | High school students saw programs they can't join | 50 programs need a diploma, and there was no way to leave them out. The age filter for 16 showed 24 of them | Fixed |
| 4 | Cards didn't say who can apply, or what the program is | We know age, grade or diploma rules for 79 programs, but no card showed them | Fixed |
| 5 | Nothing for students who don't know what they want | The home page started with a search box, so you needed to know a word to type | Fixed. Now one tap on your age, or "Get paid", healthcare and tech |
| 6 | Filters led to dead ends | 447 of 527 field and county pairs match nothing, and an empty page offered no way out | Fixed |
| 7 | Program pages hid the next step | Requirements were near the bottom, and 38 programs had no "How to apply" section | Fixed |
| 8 | Missing facts | 72 programs have no ages, 62 no price, and 94 no confirmed application status | Ongoing. It's the updater's job, and the biggest one left |
| 9 | No reason to come back | You can't save a program | Calendar reminders added. Saving needs the owner's OK |
| 10 | The career training page is very long | 32 fields, each a tall card on a phone | Next |

Smaller ones, also fixed: the home page counted 95 career training programs where Explore showed 89, broken links showed a bare "404" with no menu, and 11 program pages had no similar programs.

**What already works:** page speed, accessibility, sorting, page numbers, Back and Forward, shared links, the error message when loading fails, and expired deadlines (none are showing). 161 of 163 outside links open. The other two, Rutgers home pages, couldn't be checked from our test machine.

## Design direction

- **Answer, then explain.** Every card and page answers the same questions in the same order: what is it, what does it cost, can I join, where, by when, what do I do next.
- **Never a dead end.** Every choice shows what it leads to, and every empty page offers a way on.
- **Honest gaps.** Unknown facts become questions to ask the program.
- **Calm.** White pages, one green, two fonts. Icons only where they label a fact.

## Features we considered

| Feature | Value to students | Decision |
|---|---|---|
| Starting point: three questions, then a short list | High. Helps students who don't know what to look for | Built |
| Deadline reminders in your own calendar | High, and needs no email address | Built |
| Saved programs, kept only on your device | High. People apply to several programs over weeks | Next, if the owner agrees |
| Application checklist, on your device | Medium. Only useful once saving works | After saving |
| Recommendations by age, school, interest and budget | High, but the three questions and filters already do this without a profile | No separate feature |
| Career pathways | Medium. Each field's "Learn more" page has the start of one | Later |
| Email or text reminders | Medium. Means collecting contact details from minors | No |
| Accounts and profiles | Low for now. Adds a sign-up step and stores minors' data for things a device can do | No |

## What to do next

1. Fill in missing ages, prices and deadlines, starting with free and paid programs.
2. Saved programs on the device, then a checklist.
3. A shorter career training page, with pay to compare side by side.
4. More programs where there are few: tech, design, and South Jersey counties.
