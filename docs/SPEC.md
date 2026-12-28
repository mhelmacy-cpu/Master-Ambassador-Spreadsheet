# Master Tour & Ambassador Scheduler - agreed design

Decisions confirmed with the admissions office. This is the spec the
rebuild is built from; `data/school-data.json` holds the data it runs on.

## Sheets

### Ambassadors
Seeded with the 31 student names and nothing else - every other column
is entered by the office.

    First Name | Last Name | Homeroom | Split | Grade | Advisor | Borough |
    Gender | Race (Presenting) | Strength | Can Solo |
    Active (Yes/No dropdown)

- `Split` is A/B/C and is load-bearing: it decides which class a student
  is missing on any lettered period. See "Reading the schedule" below.
- `Grade` is needed to pair guides with visiting students of the same grade.
- No Light column either. The green/yellow light held a name back at the
  point of saving, for a second look, and the tour could not be saved
  until she had ticked a box to say each of them was fine. She picks
  every guide herself now, so the second look is the picking. Nothing
  reads the column, setup does not add it, and an older sheet that still
  has one is ignored (delete it by hand if you like).
- No Language column - dropped. The only language block inside an
  8:30-9:25 tour window all week is MMS (5th grade) on Wednesday, and
  there are no 5th grade ambassadors.

Everything about tours is on the left; contact details (student email,
both parents' names and emails) sit to the right of it. First-Time Setup
moves them there once, carrying their formatting, and does nothing on
later runs.

Three columns are written by the script, not typed:

    Signed Up   jobs she has given them, the number to look at before a tour
    Confirmed   jobs she has ticked off afterwards, the one that counts
    Jobs Done   those confirmed jobs broken out, "2 Tour Guide, 1 Lobby Greeter"

### Prospective Students

Only the tour date and the name are needed. Every other column is a rule
she can leave out by leaving it blank:

- **Grade** blank: any grade will do, and the dialog says so on that row.
- **Gender** blank: no gender rule for that visitor.
- **Race** blank: no student of color is required for them. The separate
  rule that a pair is never two students of color still applies, because
  that one is about the pair, not about the visitor.
- **Borough** blank: borough stops being a tiebreak for them.

Every one of these is reported **by name** in the staffing dialog, not as
a count. "3 active ambassadors have no Split" leaves her hunting down the
sheet for which three, and somebody missing from the class visit list is
usually one of them: their class cannot be worked out, so there is nowhere
to hand a family to.
- **Full Pay / Well Connected** blank: an ordinary family.
- **Class Visit** blank: no class visit.
- **Tour With** blank: they go round on their own, which is the usual way.

A blank column never means the family gets nobody.

**Tour With: two students on one tour.** Put the other student's name in
it and the two of them go round together. Either row will do; naming each
other on both is fine as well, and whoever is higher up the sheet leads.
What they share is **the guides and the route, and nothing else**:

- The guide places are on the leading row, once, because the two children
  share them. The other row says "going round with Sam Visitor" and shows
  the guides it is reading off that row, so it is plain from either end.
- **The class visit stays each child's own.** They start out walking into
  the same class, which is what two children with the same two guides
  means, and either one can be sent to a different class from their own
  row in the dialog. The limit per class counts them as the two visitors
  they are.
- Each child keeps their own rows on the Tour Tracker, so each is a full
  record of who was walking whom, and nothing downstream has to know
  about the pairing. A guide walking two children has two Tour Guide
  rows, which is what their slip and their email say ("Tour Guide for Sam
  Visitor", "Tour Guide for Kit Visitor").
- The **route sheet is one sheet per guide**, not two: both children on
  the header, the walk printed once, the locker line once because it is
  the guide's own, and then each child's 9:06 under their own name.

**She sets it in the staffing dialog**, not by hunting for the column:
every family's row carries a "goes round" dropdown, reading "on their
own" or "with Fia Heldebro Leon", and both rows of a pair show it.
Changing it on either row changes the one pairing, and saving writes Tour
With, which stays the record. The answer says what it did ("Adam
Gingerich and Fia Heldebro Leon go round together now, on one pair of
guides and one route"), because a pairing that did not happen has to look
different from one that did.

The column is **added when she first uses the dropdown** if it is not
there yet, rather than the pairing being dropped on a sheet that has not
had setup run since the paste. The answer says that too.

A guide she picked on the row that stops having places of its own, in the
same save that puts the two children together, lands on the places that
now exist. She picks a guide on each row and then pairs them: both guides
walk both children, which is the point, and neither pick is quietly
lost.

**Both children's guides come onto the tour**, rather than one set being
dropped: giving Adam one guide and Fia another and then putting the two
of them together means all four walking as one, which is what she meant
by it. Where that leaves more guides than **Tour Guides Per Visiting
Student**, they all stay, and "nobody" on a place takes one off.

Picking the same guide on two families is the other way to ask for this,
and it cannot work on its own, because one body cannot walk two routes.
It was a dead end that told her to give the other family somebody else
first, which is not what she wanted. It now names the dropdown instead.

A name in Tour With that matches nobody visiting that day is reported in
the dialog by name and the student goes round alone, because a pairing
that silently did not happen is a pair of guides walking one child while
another waits in the lobby. So is a chain (A with B, B with C), which
cannot be worked out: the two of them go in one Tour With and the rest
stays blank.

    Tour Date | Name | Tour With | School | Grade | Gender | Race | Borough

Grade is the one addition to what was asked for: guide pairing matches on
borough, grade and gender, so without it the grade rule cannot run.

### Tour Tracker
One row per ambassador per tour. This is the record of who did what.

    Tour Date | Ambassador | Job | Prospective Student(s) | Notes

`Prospective Student(s)` is filled in only for Tour Guides. Running totals
per ambassador (tours done, jobs done, last tour) are computed from this,
not typed.

### Keep Apart

Pairs of ambassadors who are never put together: never the same pair of
tour guides, never the same greeting crew. They can both work the same
tour, and both guide, as long as they are with different families.

Rows can be added at any point in the season. The sheet is read afresh
at every staffing run, so a pair added on a Tuesday holds that Wednesday
with no setup run in between.

First names are enough, and a double first name is matched on either
part, so "Afia" finds Afia-Kusiwaa Twumasi. A name matching nobody, or
matching two people, is reported in the warnings rather than guessed at.

The rule never bends. Where it leaves a place unfilled, the dialog says
that is why. Panelists are exempt, since those are picked by hand.

### Jobs and Eligibility

Every ambassador gets an Eligibility row automatically - staffing tops
the sheet up before it plans, so a name typed onto the Ambassadors sheet
is never quietly left out. New rows default to Yes for every job; a No
set by hand is never overwritten.
Unchanged: Panelist, Lobby Greeter, Table Greeter, Tour Guide, and the
matrix of who can do which.

## The menu

Everything is reached from one menu at the top of the spreadsheet,
**Middle School Tours** (it was called "Wednesday Tours" until tours
stopped being only on Wednesdays). It is drawn by `onOpen`, which Apps
Script runs when the spreadsheet is opened, so after a fresh paste the
tab has to be reloaded before the new menu appears. A menu that does not
appear leaves nothing to click and shows no error, and an item wired to a
function that is not there does nothing when clicked, so `t99` runs
`onOpen` and checks the menu, its two submenus, and every item against
the function it says it runs.

## A tour on any day of the week

A tour is usually on a Wednesday and can be on any day. **Staff a Tour**
opens on the next tour she has students listed for, whatever day that
falls on, and **Staff a Tour On** has a button for each of Monday to
Friday, which opens on that day coming up (today counts). Everything
inside the dialog is the same whatever the day.

Everything that depends on the day is read from the bell schedule for the
day the tour is on, not from Wednesday's: which classes the routes walk
past, which lesson each ambassador is out of, which class a visitor is
taken into at the end, and which teachers hear about it. The tour times
themselves do not move: the guides leave the cafeteria at 8:30, the
visitors go to class at 9:06 and the morning ends at 9:25, whatever the
day, and the panel and the greeting crews keep their hours too.

The automatic sends follow the tour too, at the hours they have always
gone out: the day before at 8:30am to teachers and noon to students, and
the morning of at 7:45am to both. See "Following the tour, not the
weekday".

### Routes for a day
The seven routes on her sheet are Wednesday's: they walk past the classes
that are on at a quarter to nine on a Wednesday. The first time a tour is
staffed on another day, that day's seven are worked out from the bell
schedule and added to the Tour Routes sheet, under that day's name.

How a day's route is built, which is how she builds one by hand:

- **The stops are the classes that are on while the guides are walking**
  (8:30 to 9:06), in a room in this building. Homeroom, lunch, recess and
  the Monday meeting are not stops; neither is PE in the gym, nor an
  elective that scatters a grade over six rooms. **Choices is not a stop
  either**: it is the students' own project period, there is nothing for a
  family to watch, and she does not take them in. A route that already
  has a Choices stop on it loses that line the next time anything prints,
  the same way the Co-Lab stop came off.
- **The sections of one class are one stop, not several.** The two 7th
  grade Humanities rooms, the three 6th grade ones, the three world
  language rooms: each route takes one of them, which is what gives the
  seven routes something different to see. Where there is a choice of
  rooms the stop names the teacher, because the room alone does not say
  which class it is.
- **The floors come off the room number.** A room starting with 3 is the
  top floor, 2 the second, 1 the first, and the lobby floor is the places
  with no room number of their own: the library, the board by the front
  desk, the auditorium, the co-lab. **Bottom-Up** starts in the lobby and
  climbs; **Top-Down** starts at the top and comes down. Odd-numbered
  routes go up and even-numbered ones come down, as hers do.
- **The library, the board by the front desk and the Learning Center are
  on every route**, whatever the day: they are not classes, so they are
  always there to be shown. The two downstairs fill the walk while the
  school is still in homeroom.
- The times are spread evenly between leaving the cafeteria and the class
  visit, and the last two lines are the ones every route ends with: the
  hand-over at 9:06 and the co-lab at 9:25.

### A morning when the whole school is together

Monday at tour time is the whole middle school in its meeting, so there
is no class to look into and none to take a family to at the end. A tour
still runs, and nothing about it is special-cased beyond these two
things:

- **The routes walk the same places in the same order**, from the same
  cafeteria, bottom up and top down as always, and each stop is named
  for **the class that is usually in that room**: "7th Grade
  Humanities - Elizabeth (M107)", "Mandarin (M208) - talk about world
  languages",
  "6th Grade Humanities - Amanda (M209)", "Art (M306)", "Main Science
  Lab (M307) - talk about robotics", "8th Grade Math (M308)", "6th Grade
  Science (M310)", with the library, the board and the Learning Center
  where they always are. The seven routes still take a different room
  where there is a choice of one.

  Which rooms those are is read off **her own Tour Routes sheet**, not a
  list in the script: the rooms her seven Wednesday routes walk through
  are the rooms a quiet Monday walks through, so a stop she adds or
  drops carries over. What each one is called comes from the bell
  schedule for the rest of the week, a room at a time, since nothing is
  sitting in them that morning. A room no class ever fills at that hour,
  which is what the world language rooms are, is named for itself.

  The first line of the route says why the rooms are quiet: "8:30 Leave
  cafeteria to start tour - the whole school is at MS Meeting this
  morning, so the rooms are empty: tell them what happens in each one".
- **There is no class visit.** At 9:06 the family goes to the meeting
  with their own guides, and every sheet says so: the route sheet reads
  "You and Camille Bedeau take Sam Visitor to MS Meeting with you", the
  staffing dialog says "no class visit: ... in lieu of a class visit",
  Class Visit To reads "... - MS Meeting", and the roster puts them
  there. Nobody is offered to hand the family to instead, because
  everyone is in the same room, and no class can be over its number.

It is found rather than hard-coded: `wholeSchoolAt_` says what the whole
school is at between two times, and only when **every** homeroom is at
the same thing and none of them has a lesson. So a Tuesday assembly would
behave the same way, and one grade at something of its own would not.

Two things follow from there being no lesson to go back to: the guides
are not told to stop at their locker (nothing is waiting for them), and
no class teacher is emailed about a visitor arriving. Their advisors
still hear, as always.

Once a day has routes they are hers: **nothing is ever written over
them.** Wednesday's seven stay exactly as she has them, and an itinerary
she edits on any other day survives every run after it.

The one exception is a quiet morning's route that the script itself
wrote before it knew to name the classes: a stop that is a bare room
("Humanities room (M107)"), or a first line that does not say why the
rooms are empty. Those are the script's own older words, so they are
worked out again, route by route, in the rows they already sit in, the
next time she staffs that day or prints its route sheets. A route she
has changed herself does not look like that, so it is left alone, and
Wednesday is never a quiet morning, so Wednesday is never touched.

## What the staffing command does

One command, run once the prospective students are entered. It assigns:

- **Tour Guides** - **hers to pick.** Every place comes up empty with a
  dropdown beside it, one per place, and she chooses each one. Nothing is
  suggested and nothing is decided for her. What the command still does
  for that family is everything else: the route, the grades to look for,
  the class visit, and the rules, which are worked out and reported
  against whoever she picks rather than used to pick for her. Picking the
  same person in both places on one family is refused and says why.

  **Script Suggests Tour Guides** on Settings puts the old behaviour
  back: set it to Yes and the command staffs every pair itself, two per
  prospective student, matched on borough, grade and gender. Grade and
  gender are requirements; borough is a preference. The codes are M, B, Q, X, S, J and LI: Manhattan,
  Brooklyn, Queens, Bronx, Staten Island, New Jersey and Long Island.
  Setup puts the current list back on both dropdowns, so a sheet made
  before a code existed stops showing a warning triangle against it.
  Only the dropdown and the note on the heading are touched, never a
  value. Most tours are rising 6th graders, so that pair reads
  `6 and 6 or 8`: a 6th grader first, and a second 6th grader where
  there is one free, an 8th grader where there is not. Only if a place
  would otherwise go empty does it widen further, since one guide and a
  gap is worse than a guide from another year.

  The pair always includes at least one guide of the visitor's own
  gender while anyone of that gender is free. That outranks every other
  preference, including "never two students of color" and "no Low for a
  priority family"; only the grade comes first. Where nobody of that
  gender is free at all, the pair is made anyway and the dialog says so.

  A visitor marked **Full Pay** or **Well Connected** on Prospective
  Students is paired first, and their guides come from the **High**
  Strength ambassadors, then Medium (which is what a blank counts as).
  A Low is used only if nobody else fits at all, and the dialog says so
  when that happens. It never overrides grade, gender or race - it only
  decides who is picked among the ones who already fit.

  **Can Solo.** A Yes in that column on Ambassadors says this one is
  steady enough to walk a family round by themselves. It is not a
  shortcut: everybody is paired up first, and only when the second place
  has nobody in it at all does it come into play. Then, rather than
  reach outside the rules for a second body, the family goes out with
  the one guide, and the dialog says who is on their own. Blank or No
  and they are never sent out alone. Each guide pair is assigned a **tour route** (one family
  per route, seven routes available) from the routes for that day of the
  week.
  With more families than routes, the list starts again at route 1 and
  the sharing is flagged in the dialog.
- **Lobby Greeters** - three, and **Table Greeters** - two, both **hers
  to pick** as well. Nothing is filled from the roster: every place comes
  up empty with a dropdown beside it, the same as a guide place, and the
  crew says how it stands ("Lobby Greeter (1 of 3) - yours to pick").

  The two places her panel covers downstairs are the one exception, and
  they are hers already, because she picked the panel. They yield to her
  own picks rather than stacking on top of them: a crew she has filled
  herself takes nothing from the panel, and a crew is never larger than
  the number of places it has.

  **Script Suggests Greeters** on Settings puts the old behaviour back:
  set it to Yes and both crews fill themselves from the roster, as evenly
  split by gender and by presenting as the people free allow.

It does **not** assign **Panelists**. Those are chosen by hand, and they
are chosen **first**: the staffing dialog opens on the panel, and only
once she has submitted it (or said there is no panel this week) does the
rest appear. It appears by itself at that point, and again whenever the
date or "keep what is already assigned" changes it. There is no Preview
button: one button, **Save to Tour Tracker**, which is out of reach
until the list is on the screen and goes out of reach again if working
the plan out fails. Everything after that is assigned around her panel, so a
panelist is never handed a second job - including when she unticks
"keep what is already assigned" and starts the date over, because the
panel is hers and a re-run never clears it.

She ticks them in the dialog rather than typing them onto the tracker.
**Every ambassador is offered**, in both panel lists: whoever is free
first, then anyone this tour has already given a job, marked with what
that job is ("already Tour Guide for Sam Visitor"). Offering only the
ones left over made the list a record of what the command had done, and
the panel is where she changes her mind: somebody down as a guide is
exactly who she may want to move onto it. Anyone already on the panel is
there too, ticked. Whoever is ticked when she
saves is written to the Tour Tracker as a Panelist, which is what puts
them in the Tuesday and Wednesday emails with everybody else.

Picking somebody who already has a job does not take that job off the
tracker: doing that quietly would leave a family a guide short. She is
told by name instead ("Mika Rivers is also down as Tour Guide for Sam
Visitor.") and changes it in the next step, where the guide dropdowns
are.

Unticking somebody takes their row off again. A name typed straight onto
the tracker that the dialog never offered is left alone.

The command also finishes by listing every ambassador it did not use.

**Every dropdown offers every ambassador.** The guide places, the greeter
places, the swap dialog and both panel lists all show the whole roster,
because she works down the tour changing her mind and the person she
wants is often already somewhere else. Whoever is free comes first, then
anyone already down for something that morning, each with what they are
down for written beside them ("already Tour Guide for Sam Visitor").

The class visit line under each family, and the hand-off list with it, are
worked out again the moment she changes a place, so they follow her rather
than showing what the command decided before she touched anything. All the
families go in one question, because the limit per class is counted across
the tour. That redraw reads the dropdowns and changes nothing else: the
plan the command made has to stay as it was, because saving works out what
changed by reading the dropdowns against it.

The list comes up for every family, including the three cases where it
used to disappear and leave her nothing to click:

- **Where nobody is walking them yet**, which is now every family until
  she picks their guides. The line says the class visit goes with their
  guide once she has picked one, and offers the list in the same breath,
  because a family can be sent to somebody else before anybody is
  walking them. Such a family is asked about with no guides named, so
  nothing is counted against anybody's room, and a name she picks there
  is honoured and kept: it reaches the Tour Tracker as a Pass Off row and
  is still on Class Visit To after she picks the guides.

- **Where the class cannot be worked out**, which is what happens the
  moment she swaps in somebody whose Homeroom or Split is blank. There is
  nothing to say about where that family is going, which is exactly when
  she needs to send them somewhere else, so the line says what is missing
  and the list is offered anyway.
- **Where a 5th grader is hosting them.** The line above already says who
  and which class, so this is only the list, with "Aeon Anjargolian hosts
  them (as it is)" first. A hosted family is asked about with no guides
  named, so nothing is counted against their guides' rooms, which they are
  not going to.

Picking one of them **adds that place to what they already have.**
Nobody is taken off a job to be given another: one student can be a
greeter, guide a family and be handed a family at the end of it, which is
three jobs, three rows on the Tour Tracker, and all three on their locker
slip and in their email. The answer says what else they are down for
("Blake Glenn is also guiding Sam Visitor, and stays on it"), so a clash
she did not mean is on the screen rather than a surprise on the tracker.

**One thing cannot stack, and it is the same job twice rather than two
jobs: a guide cannot walk two families at the same time.** Picking a
guide onto another family still moves them, which is what the dropdowns
are for, and the answer says what it left ("Blake Glenn comes off Sam
Visitor, who is down to Camille Bedeau. A guide cannot walk two families
at once"). Everything else about them stays. Two things are refused
instead of done quietly: taking the **only** guide off a family, which
says to use "goes round" if the two children are to tour together, and
putting somebody on the other place of the family they are already
guiding, which is a roundabout way of asking for one guide when choosing
"nobody" says it plainly.

**A pair goes down to one and back up to two.** Choosing "nobody" on a
guide place leaves the other one walking the family alone, as before. A
family walking with fewer guides than **Tour Guides Per Visiting Student**
now gets an empty place beside them: in the staffing preview as one more
dropdown ("add Mika Rivers"), and in Change Who Is Working as a block of
its own ("Sam Visitor is walking with Aurelia Walker alone"). The added
guide takes the family's own route, so the sheets and emails follow.

**The panel covers two of the places downstairs.** The crew named in
**Greeting Done By Panelists** is still the size **Lobby Greeters Needed**
asks for, three: the first **Panelists Greeting** of the panel, in the
order she picked them, take two of those places, and the roster fills the
third around them. The door opens before the panel does, so those two go
down at 8:15 and stay until the panel finishes at 9:05, which is said on
their email, their slip and in their teachers' email. It still leaves two
of the roster free to walk a family instead.

It follows them everywhere. The Tour Tracker carries both rows, their own
email and locker slip list both jobs, and the hour on all of it is the
panel's: back in class by 9:05, not 8:45. Their advisor and their class
teacher see both jobs in the row.

The panel is written to the tracker before the crews are picked, so a
panel submitted in the same save still covers the door that run. Where no
panel is saved, or it is shorter than the places it owes, the roster fills
what it can and the crew says what the panel still owes. Setting **Panelists
Greeting** to 0 hands the crew back to the roster and **Lobby Greeters
Needed**; naming the other crew in **Greeting Done By Panelists** swaps
which one they cover.

The command's own suggestions give nobody a second job: whoever has done
fewest jobs so far is offered first, so the work spreads evenly across
the year. **Her own picks are another matter.** Every list offers
everybody, with what they already have beside the name and the free ones
first, and picking somebody who is already down for something gives them
both.

### Changing a guide before it is saved

Every guide in the preview is a dropdown holding that person plus
everybody who could guide (active, allowed the job), each shown with
grade, gender, race, strength and how many jobs they have done, least
busy first. Anybody already working that tour is in the list too, with
that job written beside their name. Change as many as she
likes and press Save: what she picked is what reaches the Tour Tracker
and Prospective Students.

The swap is refused only where it would break the sheet rather than a
matching rule: a name not on the Ambassadors sheet, somebody not Active,
a guide who would end up walking two families at once, or two people the
Keep Apart list says cannot walk the same family. Anything else goes
through, and the Saved message says what each swap did to the pair.

Each dropdown also offers **nobody**, which takes that place off and
sends the family out with one guide: two down to one, decided there
rather than left to the Can Solo rule. The option names whoever would
be left, and says so where that student is not marked Can Solo. It
re-labels itself as the other dropdowns change, so after swapping one
guide it names the new one rather than the one who has gone. The only
thing refused is emptying a pair altogether.

The **Lobby Greeter** and **Table Greeter** crews work the same way: a
dropdown per place, offering everyone free who is allowed that job, and
**nobody** to leave the place empty and let the crew run one short.

"Change Who Is Working..." carries the same **nobody** option for a
guide on a tour that is already saved. It deletes that Tour Tracker row
and writes the remaining guide back onto Prospective Students. It will
not take the last guide off a family, and it is guides only: a greeter
is cleared on the sheet.

A pair already on the tracker from an earlier run gets dropdowns too,
with "keep what is already assigned" still ticked. Saving then takes the
row it replaces off the Tour Tracker before writing the new one, so the
old name never sits there beside it. Only the pairs and crews actually
changed are touched; the rest of the tour is left exactly as it was.

A Yes/No column reads Yes, yes, Y, TRUE or a ticked box as yes.
Anything else, blank included, is a no.

## Changing who is working

"Change Who Is Working..." opens the whole roster for a date: every job,
who has it, who they are working with, and a list of everybody who could
take it over: active, allowed that job on Eligibility, and not kept apart
from anyone on the same pair. Each name is shown with grade, gender,
race, strength and how many jobs they have done, least busy first, and
anyone already working that tour has that job beside their name. Picking
one of them keeps what they have and adds this, and the answer says so;
the exception is the guide walking two families, as above.

Pick a name, press Swap, and it is written to the Tour Tracker there and
then. Every email, route sheet and locker slip is built from the tracker
at the moment it goes out, so they all follow the change without
anything else being re-run.

After a guide swap it says what the new pair looks like: a gender or
race rule no longer met, a Low on a priority family, a guide from the
wrong year. It swaps anyway. The decision is hers; the note is so she
sees what she has done.

### Reference sheets
Bell Schedule 5, Bell Schedule 6, Bell Schedule 7, Bell Schedule 8,
Teachers, Tour Routes, Settings.

The **Route** on a guide row is kept in step with the plan on every save.
A row is written once, so a family whose route has since changed went on
carrying the old number: putting two children together gave them one
route everywhere except on the tracker, which is what the printouts and
the emails read.

**Tour Routes** holds the walks, one itinerary per route, with a **Day**
column saying which day of the week each belongs to. Everything on that
sheet before the column existed is a Wednesday route, so that is what it
is filled in with, and a blank is read as Wednesday. Each day's seven are
seeded once and never rewritten, because she edits them: Wednesday's at
setup, and another day's the first time a tour is staffed on it (see
"Routes for a day"). **The Co-Lab is
not a stop on any of them.** Changing that in the script alone would do
nothing to a sheet that already has rows, so setup takes the line off her
own sheet and says so ("the Co-Lab stop came off route 1"). Only that one
line goes: every other stop, and anything she has typed herself, is left
exactly as it is, and the stop cannot come back, because setup looks every
time. The last line of every route is the end of the morning, which is
still the co-lab, and a line that names the old place is brought up to
date from **Visitors End In** at the same time.

Jobs also carries `Out of Class From` and `Out of Class To` - how long
each job really keeps somebody away, which is not the length of the
period they are missing. A greeter is back before the bell.

**Her sheet wins over the script, and brings itself up to date.** The
hours are on the Jobs sheet so she can change them, which means changing
them in the script reaches nothing on its own: her sheet keeps saying
what it says. A cell still holding one of this script's own older answers
is therefore rewritten, and a time she has typed is left exactly alone.
That used to happen only when setup ran, so her locker slips went on
saying 8:25 for the greeters after the script had moved them to 8:15.
Everything that prints or sends does it now, so the first slip, email,
roster or staffing run after a paste is enough.

**Check This Script** prints the two side by side, job by job, with
anything she has changed in bold, because a printout showing an hour she
did not expect is answered on that sheet and not in this script.

    Panelist        8:25 AM - 9:05 AM
    Lobby Greeter   8:15 AM - 8:45 AM
    Table Greeter   8:15 AM - 8:45 AM
    Tour Guide      8:25 AM - 9:05 AM
    Class Buddy     9:05 AM - 9:25 AM

**The greeting crews go down at 8:15**, ten minutes before anybody else:
the first families are at the door before the ambassadors meet in the
cafeteria. That hour is theirs, not the tour's, so their own email and
their locker slip say 8:15 while everybody else's still says 8:25. Each
student is told the start of their own earliest job, falling back to
**Ambassadors Report At** where a job has no hours of its own, which is
how somebody on the door and on the panel is asked for 8:15 and kept
until 9:05.

The first block of the day starts at 8:45, so a greeter finishing then
misses no class at all. Their teacher is told anyway, because a teacher
wants to know their student is working the tour. The class they walk into
at the end of the job hears, under **Your Student Is on Tour Duty**: the
hours, the job, and plainly that they are not missing the class but may
walk in right on the bell. A guide, who is out until 9:05, is still
reported absent under **Student Out of Your Class**, and a teacher who
gets both, or who is also receiving a visitor, gets one email.

The advisor always hears, whether or not any class is missed.

The sheet wins over the script, which is what lets her change an hour
herself. That also means changing an hour in the script does nothing on
its own, so setup brings a cell still holding one of the script's own
older answers up to date and says which ones it changed. A time she has
typed, and any job she has added herself, are never touched.

## Class visits at the end

At 9:06 every family is walked into a class. Most weeks that is one of
their own guides' classes; where she has handed them off it is somebody
else's.

The script counts how many families land in each teacher's room and
reports it, and **it never moves anybody to even them out, and never
refuses one**. The count is a warning, not a limit: above
`Warn Above Visitors Per Class` on Settings (3) the staffing dialog says
so on that family's own row ("that class is getting 4 visitors. Which is
fine if you want it. To spread them out, hand this family to somebody in
another class below") and in a summary of every class taking visitors.
What to do about it is hers, including nothing.

That setting was called `Max Visitors Per Class`, which read like a rule
and never was one. Setup renames the row on her own sheet, keeping
whatever number she had set, and the old name is read as well until it
does.

Every family gets a hand-off dropdown listing everybody else who could
take them, each with the room they would be in and how many are there
already, ordered emptiest first and with the people working the tour
before the rest. Whatever she picks is written to **Class Visit To** on
Prospective Students, and **Pass Off** on the same sheet says Yes where
the family is handed to somebody who was not guiding them.

Class Visit To is also the override: type any ambassador's name in it
and they take the family, whatever the script worked out. **Pass Off**
is what makes it an instruction rather than a record, since the script
fills Class Visit To in on every family. A name that still belongs to
one of the visitor's own guides is honoured either way; anything else
needs Pass Off set to Yes. That is what stops a name left over from a
guide she has since swapped out on the tracker quietly putting them back
in charge.

The Tour Tracker carries a **Class Visit** column, next to Route, saying
on each row where that row's family goes at the end:

    Tour Guide     Takes them to Math in M311 (Chantilly)
    Tour Guide     PASS OFF to Jane Moss - Science in M307
    Tour Guide     Goes back to class - Jane Moss takes them to Math in M311
    Tour Guide     Hands over to Alexander Rogoff - Spanish in M209
    Pass Off       Given Robin Visitor in Science in M307
    Class Buddy    Spanish with Mary Katherine in M209

A greeter's row is left blank, because they take nobody anywhere.

It is rewritten whenever anything changes it: saving the staffing
dialog, a swap or a hand-off on "Change Who Is Working...", or saving a
job by hand. It is read entirely off the sheets rather than off a plan,
so it is right whichever of those did the changing, and a row that no
longer takes anybody anywhere is cleared rather than left saying
yesterday's answer.

**Typing a name into Class Visit To works on its own.** The script
always writes the long form, "Jane Moss - Math in M311 (Chantilly)", so
a bare name is hers and is followed at once, with no need to set Pass
Off. The long form is only followed where Pass Off says it is meant, or
where it still names one of the visitor's own guides, which is what
stops a name left over from a swapped-out guide putting them back in
charge.

**Calling a hand-off off.** Two places do it. In the staffing preview
the dropdown on that family gains "No hand-off: back to their own
guide", and saving clears Class Visit To and Pass Off. In "Change Who Is
Working..." the Pass Off row itself offers "no hand-off: back to their
own guide", which deletes the row and clears the same two cells at once.
Either way the family goes back to their own guide, nothing is left on
the sheet telling it to come back on the next save, and the student who
was going to receive them stops being emailed about it.

Whoever is handed a family gets a **Pass Off** row on the Tour Tracker,
so they are on the roster, in the counts and there to tick off
afterwards. Handing the family on again moves the row; saving twice
does not duplicate it.

They also get their own **email and locker slip**, whether or not they
had a job that morning.

**Where the morning ends** is the setting **Visitors End In**, and it is
not where it starts. Ambassadors report to the cafeteria at 8:25
(**Ambassadors Report To**), bar the greeting crews, who are down at
8:15; a visiting family is taken to **the co-lab**
at 9:25 and left with her there. Every sentence about the end of the
morning reads it from that one setting: the students' emails, the
teachers' emails, the locker slips, the route sheets and the Tour Tracker
notes. Change the setting and all of them change together.

A setting added after her spreadsheet was made is put on the end of the
Settings sheet the next time setup runs, with its default. A value she
has changed is never touched.

A hand-off is not a job that takes anybody out of class. They are sitting
in the room already and the visitor is brought to them, so their email
says who is bringing whom, where and when, what to do with them and to
take them to the co-lab at 9:25, and nothing else. No reporting to the
cafeteria at 8:25, and no line about when they are back in a class
they never left. Their slip reads the same way. Somebody who is handed a
family and also has a real job on the tour keeps both lines, read off
that job's own hours.

Every active ambassador whose class can be worked out is on the hand-off
list, the family's own guides included and first, marked "their own
guide". Nobody is filtered out of it and it is never cut short: a name
she goes looking for has to be there, and a name missing with nothing on
screen to say why is a bug, not a shortcut.

**Picking one of their own guides is how she says which of the two takes
the family.** Where the two sit in different rooms the command takes the
academic one, and that is a preference, not a decision: she picks the
other off the same list. It is not a hand-off and nothing treats it as
one, so Pass Off stays No, nobody gets a Pass Off row, and the other
guide goes back to their own class at the door as usual.

Where the two of them share a class the list also offers **"Both of them:
Avery Griffiths and Mika Rivers take them together"**, which is what
happens of itself in that case and so is how she asks for it back after
picking one.

Her answer has to survive the save, and that is what the words **"Your
pick: "** in front of Class Visit To are for. The command writes its own
answer into that column after every save, in the same shape, so without
a word to tell the two apart the guide she picked was quietly replaced
on the next save by the one the command would have chosen. A line with
nothing in front of it is only the command's record of what it worked
out last time and settles nothing, which is what lets a homeroom she has
since corrected change the answer. A hand-off to somebody who was not
guiding the family has the Pass Off column to say the same thing. Two
names in that column, hers or the command's, mean both of them walk the
family down; two names in two different rooms cannot, and that is
reported rather than half done.

The **5th graders marked Can Host a Visitor** are on that list too, under
the middle school, each shown with the class they host in. Picking one is
not a hand-off at all: it is the class visit the script has always had, so
it writes one. The Class Visit column says which language class, a Class
Buddy row says who is hosting, and Class Visit To and Pass Off are left as
a record rather than an instruction. From there the ordinary class-visit
path takes over: the guides hand the family over at the door, the 5th
grader hosts and walks them down at the end, their teacher is emailed, and
the 5th grader gets no email and no locker slip, because they are told in
person. A family a 5th grader is hosting is out of the hand-off machinery
altogether.

The order is: a different room first, then whoever is working the tour,
since they are out of class anyway and know how the morning runs, then
the emptiest room. Somebody sitting in the room the family is already
walking into comes last, marked "same room", because it is a real answer
(the guide has to leave, another student in that class takes the visitor)
and rarely the one she wants.

**A pair who share a class stay together.** Where the two guides on one
family are in the same class at 9:06, they both take their visitor in
and both walk them to the co-lab at 9:25: "You and Avery
Griffiths take Sam Visitor to Math in M311 with you." Neither of them is
sent back on their own, and neither hands over their name tag.

Two ways of knowing they are together: the block at 9:06 reads the same
for both of them, or they are in the same grade, homeroom and split,
which puts them in the same room even where the block itself is an open
choice the schedule cannot read for one student (a language period,
Majors, Electives). Other pairs in the same room are not this guide's
business and are not mentioned.

Three things follow from a hand-off:

A hand-off reaches the route sheet whether the family has two guides or
one. A solo tour is handed off like any other, and the sheet reads off
what she decided rather than working it out again from the guide's own
schedule.

- **The route sheet.** The guide's page ends, in large type, with
  "Hand Robin Visitor to Jane Moss (Science in M307)." and "Give them the
  route, the clock and YOUR NAME TAG. Back to class, you are finished."
  Underneath, a block headed FOR JANE MOSS: "Take Robin Visitor to
  Science in M307. At 9:25 AM take them to the co-lab and wait with them
  for Maren." Said in as few words as it can be: these are the last lines
  on the sheet and they are set large, so every extra clause is two or
  three printed lines of a page that has to hold everything.
- **The teacher whose room it is** gets their own email, naming the
  visiting student, who is bringing them up and who they will be
  sitting with.
- **The test** shows that email too, on both days.

Where the two guides go to different rooms, only one of them walks the
family to class, and unless she has said otherwise that is the one in an
academic class: Humanities,
Maths, Science, English, History or a world language. Anything else,
Art, Music, PE, Band, counts as the other kind. Where both or neither
are academic it stays with the first guide, and where they share a class
they both go. The guide who goes back is told where the family has gone
and nothing else: "Avery Griffiths takes Sam Visitor to Math in M311. Go
back to your own class. You are finished."

On a route sheet the handback line names the class the guide is walking
into, read off their own schedule: "Take Robin Visitor with you to Math
in M311." The subject is the words before the first split letter, set of
initials or room, and the room comes from the block itself, so `Hum Bs
ES+SdB M107 M108` prints as "Humanities in M107 or M108". Where the
block cannot be pinned to one class, or the student has no Split, it
falls back to "to class".

A class teacher whose student is guiding is told, in bold, who is about
to arrive with them: **Please expect a visitor in your class as well:
Robin Visitor.**

The teacher email prints this window, the student email uses the end of
it for "back in class by", and it is also what decides which class the
email goes to - a panelist back at 9:05 is not reported absent from a
period starting after that. All of it follows the sheet, so changing a
time there changes what goes out.

## Reading the schedule

Every student belongs to two cross-cutting groups: a homeroom pod (their
advisory) and a split (A/B/C, grade-wide). Roughly half the week runs in
each.

- A block carrying a section letter - `Math A`, `Art B`, `Science C` -
  belongs to the SPLIT group that letter names.
- A block with no letter - `Hum DR M211` - belongs to the POD.

Each pod column carries exactly one letter all week (DJM=A, AOS=B, CCM=C,
EEL=A, MSB=B, CJM=A, RSS=B), which is what makes the column look like the
pod until you check a student whose split differs from it. Sixteen of the
thirty rostered ambassadors are that case.

### The schedule sheets

One sheet per grade: **Bell Schedule 5** through **Bell Schedule 8**,
columns `Day | Grade | Homeroom | Split | Start | End | What / Teacher /
Room`. Grade holds the number (`6`), Split the letter (`B`).

A row is one split group at one block, and nothing is left blank. So
filtering Homeroom to AOS and Split to B gives 6B-in-AOS's whole week,
in order, about fifty rows, with nothing to work out. Two consequences:

- A block taught in split groups belongs to the whole grade, so it is
  repeated under each homeroom in that grade. 6A in AOS does the same
  `Math A` as 6A in DJM, even though the school prints it under DJM.
- A block the whole homeroom attends together is written out once per
  group, so correcting one means correcting it under each letter.

Total rows are higher than the single sheet was (104 / 441 / 200 / 200
against 403), because of that repetition. The point is that no one sheet
holds another grade, and any one student's week is a filter away.

First-Time Setup builds a grade's sheet only when it is not there or is
empty, so nothing she has typed is ever overwritten. Where the old single
`Bell Schedule` sheet still exists, its rows are the source it builds
from, so corrections made there carry across. After that nothing reads
the old sheet, and the staffing dialog says so until she deletes it.

A student with no Split on file cannot be placed in a group, so every
version of the block comes back marked as needing her rather than one of
them being guessed at.

### Staffing again after a late sign-up

"Keep what is already assigned" is ticked by default. Ticked, the
command leaves every pair, route, crew and class visit already on the
Tour Tracker exactly as it is, and staffs only students who have no
guides yet - routes carry on from the last one used, and nobody already
working gets a second job. Untick it to start that date over.

Panelists are never touched either way: the command does not assign
them, so it does not delete them.

## Confirming a tour afterwards

"Confirm a Tour Afterwards..." lists everyone staffed for a date, all
ticked. She unticks whoever did not work and saves. A tour that never
happened has its own box, which marks everyone at once.

Anyone left unticked is written as No rather than blank, so "not yet
confirmed" and "did not turn up" stay different things. Re-opening the
date brings her own answers back rather than a fresh list.

A no-show is not charged against the child: fairness counts every job
except one marked No, so a child pulled on the day goes first next time.

## Scheduling emails

"Scheduling Emails..." is her letter to a family whose application has
come through: call me and we will book the parent interview and the
student assessment. One letter per family, so each is addressed to the
parents by name and names the child.

### Where the names come from

The spreadsheet the **application data formatter** fills, so the names
are never typed twice. Its link is on the Settings sheet as **Applicants
Spreadsheet Link**, and the dialog can be pointed somewhere else, or
back to this spreadsheet, without touching Settings.

That spreadsheet has a tab per division, and the script matches each one
by its own name: a tab saying 5 and 8 (or "middle") for the middle
school letter, 1 and 4 (or "lower") for the lower school, and "Pre-K",
"K" or "kindergarten" for the youngest. A tab named something it would
not guess can be named in Settings under **Applicants Tab 5-8**,
**Applicants Tab 1-4** or **Applicants Tab K/Pre-K**.

**The columns are matched by what their headers say**, not by position
and not by a list in the script, so "Applicant Name" and "Student Name"
both work, and a first name and a last name in two columns are read as
one child. A parent column is one that says parent, guardian, mother,
father, caregiver, adult, contact or household, or starts with P1 or
P2, and never one that says student, applicant or child. Their names
can be whole or in pieces, numbered or not, with the familiar name
(also "preferred", "nickname", "goes by") read as the name they use. The dialog prints what it decided:
"Read off Applications 5th-8th in Application Data 2027-28: 3 row(s),
name from Applicant Name, grade from Grade Applying To, parents from
Parent 1 Name + Parent 1 Email". A guess that is wrong is something she
can see rather than something that quietly writes to nobody.

Where a column is missing it says so and lists the headers it can see.
A link that will not open, or a division with no tab that matches, says
that too and reads the Applicants tab here meanwhile: a wrong line in
Settings never leaves her unable to write to anybody.

**The K and Pre-K tab has no parents on it**, and cannot have. Those
children are still listed, marked "no parent name and no parent email",
with "add their parents" beside them, which fills the type-in boxes with
the child's name and grade so only the parents are left to type. Typed
parents go beside the child on the formatter's tab where it has columns
for them, and onto the Applicants tab here where it does not. Either
way, a child is listed once: the entry that can be written to is the one
she sees.

The date a letter went out is written back onto the tab the family came
off, and a tab with no column for it gets one added at the end.

### The name they go by

Nobody is written to by a name they do not use. A sheet that keeps a
first name, a familiar name and a last name is read as all three, and
the familiar one takes the first name's place: Charles, Charlie,
Bergman is **Charlie Bergman**. Ravenna's own way of writing it, with
the familiar name in brackets inside the whole name ("Charles (Charlie)
Bergman", "Mr. Cormac (Cormac) Walsh"), comes out the same way, title
and all taken off.

It holds for parents as much as for children, so the letter opens "Dear
Katie Ng," where the sheet says Katherine. A familiar name that is
already their first name changes nothing, and something in brackets
that is not a name ("(2nd)") is left alone.

Because the two forms are both that child, a family pasted in as
Francesca Walsh finds the row the formatter wrote as Frankie Walsh, and
is filled in beside her rather than added again underneath.

### Paste Applicants In

A menu item of its own, for a morning's applications at once: **Paste
Applicants In...**. A block copied out of Ravenna goes in the box, and
before anything is written she sees every row as it was read, with the
tab it is going on:

    Student          Grade  Parents                    Goes on
    Theo Vance       7      Mia Vance / mia@...        Applications 5th-8th
    Opal Reed        K      Jo Reed / jo@...           Pre-K and K
    Juno Park        3      Rosa Park / rosa@...       no tab here for 1st to 4th

**Each child is sorted onto the processed tab for their own grade**,
not the one on screen: a 7th grader and a K child pasted in together
land on different tabs. A grade that cannot be read, or a division with
no tab on that spreadsheet, is listed with the reason and left out
rather than written somewhere she will not look at.

From there it is the same door a typed family goes through: a child the
tab already has gets their parents filled in beside them, and a child
it has never seen is added **under the last applicant on that tab**,
not at the top and not at the bottom of the spreadsheet. The dialog
says which row each one landed on.

**A name is written into whatever columns the tab keeps for one.**
With a whole name, a first and a last, all three are filled from the
one name she pasted:

    Student Name      First Name   Last Name
    Maren Helmacy     Maren        Helmacy

With a first and a last only, those two; with one column, the whole
name. The familiar name column is left alone, because that one is hers.
Parents are written the same way, so "Janine Walsh" fills Parent 1
Name, Parent 1 First Name and Parent 1 Last Name.

Read back, a surname in a column of its own goes onto the name it
belongs to and never twice, so a tab holding only a first name beside
it still reads as "Frankie Walsh".

**The surname is never the thing that gets dropped.** Ravenna writes a
name four or five ways and all of them keep it: "Charles (Charlie)
Bergman", "Bergman, Charles (Charlie)", "Bergman, Charles", "Charles
Bergman (Charlie)" all read as Charlie or Charles **Bergman**. The
bracketed name takes the first name's place and nothing else moves.

**A first name and a surname in two cells of their own** are both the
child: "Maren" then "Helmacy" reads as Maren Helmacy, the same as
"Maren Helmacy" in one cell or "Helmacy, Maren". The cell is only taken
as a surname where it is a single word that reads like a name and is
not a grade.

**"What the script sees"**, the other button, prints in plain words
which build is running, which tab each division is being read off, how
many applicants are on it, which row they start on, every header with
its column letter, and which column it is using for the whole name, the
first, the familiar, the last, the grade and each parent. No names and
no addresses are in it, so it can be copied out and sent to somebody
when a tab is being read wrongly.

**"Which column is which"**, the button beside Add them, shows each
processed tab, how many applicants it has, which row they start on, and
which column it is using for the student, the surname, the grade and
each parent, with every header on that tab to choose from. Whatever she
picks is kept in Settings as "Columns on <tab>" and wins over the
script's own guess from then on. It is the answer to a sheet whose
headers say Mum/Dad 1 or Child and Surname, which no amount of guessing
will get right.

**Where the applicants start and stop** is worked out rather than
assumed. The header row is the row out of the first ten that reads most
like one, so a title or a blank line above the headers costs nothing,
and the list ends at the first two empty rows in a row, so a note typed
in forty rows below them is neither read as a child nor written over.

**Then, and only then, the letters.** Once they are on the sheet the
dialog offers the scheduling letter to the ones with an address, in
drafts or sent, each getting the letter for its own division, because
that is the next thing she would do and the order she does it in. The
full Scheduling Emails dialog is still there for a test send, a
calendar time, or the applicants who were already on the sheet.

### Pasting a batch in

"Or paste a batch in" takes rows copied straight out of Ravenna, as
many as she likes, and shows what it read before any of it lands.

With the header row copied too, the headers say which column is which,
exactly as they do on the formatter's sheet. Without it, **the
addresses are the anchor**: each address found is a parent, and the two
cells in front of it are that parent's name and the name they go by,
which is how she copies them. The child is the first cell, turned round
where Ravenna wrote it "Walsh, Francesca", and the grade is the first
cell that is a grade on its own, so the "K-6" of grades attended at
their last school is not mistaken for one.

**The relationship status and the FA come across with them.** A pasted
row carries them into their columns on the processed tab, so the thing
she pastes once is the thing the printed sheet reads later. With the
header row copied they are exact. Without it, **the end of the row is
looked at first**, which is where she keeps them: the cells past the
last address. A status is one of the words a status is (married,
divorced, separated, single, partnered, widowed and the rest), and the
FA is a yes or a no, taken where there is exactly one of them to take,
so the "No" against Is Sibling in the middle of the row is passed over
for the "Yes" on the end of it. A cell she has already filled in or
corrected is never written over.

**The order of the columns is hers to change.** On the sheet nothing
is read by position at all, and a numbered parent keeps their number
wherever their columns are moved to, so Parent 2 sitting left of Parent
1 does not swap who is greeted first. In a paste, the names are looked
for in front of each address and then behind it, so either way round
reads.

**Everything else on the row is hers and is passed over**: the school,
the dates, the ticks and the notes she keeps beside them. A row whose
address did not come over is listed as left out rather than written
down half finished, and a paste with nothing applicant-shaped in it is
refused.

Each row then lands where a typed family lands: beside the child on the
formatter's tab where there is room for a parent, on the Applicants tab
here where there is not. A parent already on the row is never written
over; only the empty places are filled.

It also reads its own sheet, **Applicants**, which she fills, **or she
types the family straight into the dialog** and fills nothing at all.

### Typing a family in

"Type a family in" at the top of the dialog takes a student name, a
grade, and one or two parents with their addresses. They join the list
underneath, ticked and ready, and from there they are treated exactly
like a family off the sheet: the same letter, the same preview, the same
drafts.

A tick decides what is written down:

- **Ticked (as it starts),** the row is written onto Applicants for her,
  so she never types into the sheet but still has the record, and the
  letter is stamped into Scheduling Email Sent as it is for everybody
  else.
- **Unticked,** they exist in that dialog only. The letter goes, nothing
  is written anywhere, and the dialog says so afterwards rather than
  letting her think it was recorded.

A typed family that is missing a name or an address is listed with what
is missing, the same as one off the sheet, and cannot be written to until
it is there. An address with no @ in it counts as missing.

### What the sheet holds

    Student Name             hers to type
    Grade                    hers to type, Pre-K and K included
    Parent 1 Name            hers to type
    Parent 1 Email           hers to type
    Parent 2 Name            hers to type, where there are two
    Parent 2 Email           hers to type, where there are two
    Scheduling Email Sent    written by the command, never typed
    Notes                    hers

A child with two parents gets one letter addressed to both of them,
greeted **by the names they are called by**: "Dear Alana and Mattie,".
A title is not a name, so "Mr. Cormac Walsh" is greeted as Cormac, and
something that is not a name at all, which is what "Parent of Robin
Chen" is, is left exactly as she typed it. A couple who go by one line
can still be typed as one, with the second pair left empty.

**The paragraph about a delay in returning a call is in italics** in
the email. It is marked `{i}...{/i}` in the letter, which the plain
text version drops and the email turns into italics, after everything
she wrote has been escaped: those are the only tags that can come out
of a letter.

**The hours in the letter are the Calling Hours settings**, written
the way she writes them ("9:30AM-5:00PM"), so the letter can never
promise an hour the send times would not use.

**Her signature goes under every letter**, after "Best, Maren": her
name, her title, the school, the address, her number, her email and the
website, with the address and the website as links in the email itself.
It is one cell on the Settings sheet, **Email Signature**, so changing
it there changes every letter.

Either pair can stand alone. One parent is one address and no stray
comma, a second parent with no address of their own is still greeted, and
a sheet set up before there was a second parent, whose columns say
"Parent Name" with no number, is read as it stands rather than retyped.

Not Prospective Students. That sheet is who is coming on a tour, and the
two are not the same people: an application comes through without a tour,
and a tour happens without an application. Nothing about a tour reads
this sheet, and nothing here reads the tour.

The child's name is typed once, on this sheet, and read from there. Typed
either way round it reads the same: "Twombly, Cy" is Cy, not Twombly.

The dialog lists **every** family, the typed ones among them, including
the ones it cannot write to yet, because a name missing from a list is a name she cannot act on. A
family with no parent name or no address is shown with the reason and
cannot be ticked. Anyone already written to shows the date and starts
unticked, so a second run picks up only the new families.

**Test is ticked.** Every letter comes to her instead, marked as a test
and naming the family it would really have gone to, and nobody is marked
as written to: a test must not make a family look dealt with. Unticking
it arms a real send, which asks a second time before it goes, since a
dialog cannot use the browser's own confirm box.

Only a real send stamps the date into Scheduling Email Sent, and only
against the families it actually wrote to.

### One letter in three dresses

Each letter says which grades it is for, and the dialog is told, so the
families in the band she has picked come up ticked and "Only these
grades" works. (It was not told until now, so nobody was ever ticked for
her.)

She picks the division at the top of the dialog, and the families whose
Grade falls in that band are the ones ticked. Everyone else stays on the
list, unticked, so she can add somebody whose grade she has not typed yet.

Every division gets the same words. Two things move:

    5-8        ms-admissions@lrei.org    student assessment
    1-4        ls-admissions@lrei.org    student assessment
    K/Pre-K    ls-admissions@lrei.org    student playgroup

The subject follows the appointment, so the youngest two say Student
Playgroup where the others say Student Assessment.

It is written as one body with those two holes in it rather than as
three copies, so a change to the wording cannot reach two divisions and
miss the third. A test holds the three to that: the K/Pre-K letter must
be the 1-4 letter with the one word changed, to the character.

### Into her drafts, or straight out

The dialog offers both, and **Drafts is what it opens on**. A draft is
written by her own account, so it goes out from her address and lands in
her own Sent, and she reads it over before anybody else does.

Only a real send asks a second time first, and only a real send is
offered the test copy: a draft is already a thing she reads before it
goes. The sheet records which: `drafted 2026-11-17 (K/Pre-K)` against a
draft, the bare date and division against a send. A draft has reached
nobody and must not read as though it had.

### The wording is hers

The letters in the file are defaults, not rules. A Settings row named for
a division replaces either half of one:

    Scheduling Email Body: 1-4
    Scheduling Email Subject: K/Pre-K

`{parent}` and `{student}` are filled in wherever they appear, so she can
rewrite any of them without anybody touching the script.

## Writing an email by hand

"Write an Email..." is her own correspondence, not the automatic
reminders. She picks an audience, ticks the people, types the message,
and it **opens in Gmail** with the addresses, subject and text already
in it, for her to read over and send. Nothing in this dialog ever sends.

It works through a compose link, which is only a URL. Nothing here
touches a mail service, deliberately: the moment one is named anywhere
in the file, Apps Script demands access to her whole mailbox and
refuses to run anything at all until it is granted, which a school
account may not be allowed to do. A list too long for a URL is flagged,
and the addresses come back as text to copy instead.

    Teachers                        from the Teachers sheet
    Ambassadors                     their own addresses
    Ambassadors and their parents   both, per child
    Parents only                    labelled by the child, addressed to the parents

Everyone goes in Bcc by default, so a family never sees another family's
address; one untick puts them all in the To line instead. Anybody ticked
who has no address on file is named back to her rather than quietly
dropped.

## Finding a time to see somebody

"Find a Time to See Somebody..." has nothing to do with tours. Pick a
day and a start and finish time, tick whoever she wants to see (tick
nobody and it shows everyone), and it reads the schedule the same way
the tour emails do: split groups followed properly, not the homeroom
assumed.

It reports, per student, what they would be walking out of, the time of
that block and who teaches it. Lunch, recess and homeroom are included
and marked, since those are the answer to "when can I catch them"
rather than something to pull them out of. A block the schedule does
not pin to one class says so, and a student with no Homeroom or Split
is named rather than guessed at.

Nothing is written and nothing is emailed. A button turns the same
answer into a Google Doc for printing or forwarding.

## Printouts

Three documents, all built as Google Docs so they can be corrected on the
morning before they reach the printer.

- **Print Tour Routes** - one page per tour guide, addressed to them by
  name, ordered route 1, route 1, route 2, route 2, so the stack comes
  off the printer ready to hand out. Double spaced, short sentences, and
  it always ends by saying whether they are done. Their copy carries who
  they are taking, who is with them, the walk itself, and what to do at
  9:06 - which differs between the two guides, so each is told only
  their own part.

  **It is one page, always.** A second sheet is the one a guide leaves on
  the printer, and the end of the morning is on it. Google does not tell
  a script where a Doc will break, so each sheet is collected as lines
  first, its height worked out at the width it will have, and the airiest
  look it fits in is the one used: double spaced at 11 point for an
  ordinary sheet, closing up through 1.5 and 1.15 and, only if it has to,
  to 10 point with half-inch margins. Nothing goes below 10 point. The
  heaviest sheet there is - two children going round together with a
  class visit each - fits at 1.15. A sheet may only fill 94% of the page,
  because the height is worked out rather than measured and a sheet that
  only just fits is one a long name spills. `t100` measures every sheet
  for every day of the week and holds this down.

  A guide who takes their visitor into their own class is told first, in
  the same large type, to **"Stop at your locker with your visitor if you
  need anything, then go to class."** The next thing that happens to them
  is a lesson, and their books are upstairs. Then the class visit line. A
  guide whose family goes to somebody else is not told it, because they
  go straight back to the class they came from, and neither is whoever
  receives the family, who never left theirs.

  It used to send them to the cafeteria instead, which was right while
  they brought everything down with them at 8:25. They do not.
- **Print Locker Slips** - one slip per ambassador, several to a page in
  bordered boxes so the page cuts into strips. They go up on lockers on
  Tuesday morning, so each one is a handful of lines and no more: name
  (with homeroom and advisor, for sorting the pile), the date in full, the
  job with the visitor and route, where to be and when they are back, and
  that there is **nothing to bring down**: they can go to their locker
  once the tour is over. Somebody who is only being handed a visitor at
  the end stays in their class all morning, so their slip says that
  instead.
  The 5th grade class visit buddies are left out, the same as the emails
  - they are told in person, and their instructions print on the
  visitor's route sheet.

- **Print the Tour Roster** - everybody on duty, one line each, with a
  box to tick as she hands out their name tag and, for a guide, their
  route sheet. The class visits are underneath it, one line per visiting
  family. It is the same document that goes out with every send, so the
  button is only a way of having it without sending anything.

      *  AURELIA WALKER   (CCM - Marco)  *
      Wednesday, October 7   * . *    Have a great tour!  * *
      * Tour Guide for Visitor 1, with Charlotte Schwartz
      Cafeteria 8:25 AM. Back in class by 9:05 AM.
      Nothing to bring down. You can go to your locker after the tour.

  **They are meant to be looked at.** A slip goes on a locker door among
  everything else taped to one, and a plain box of bold text is easy to
  walk past, so: a star either side of the name, which is set larger and
  in colour; a star for a bullet on the job itself; the date and the line
  about the locker smaller and grey, because they are the same every
  week; and a thank you, in italics, the only thing on the slip that is
  not an instruction. A guide reads *Have a great tour!*, the panel
  *Thank you for being on the panel!*, the door *Thank you for being the
  first face they see!* and somebody taking a family at the end *Thank
  you for taking them on!*

  **The date, the stars and the thank you share one line.** The right
  half of that line is empty on every slip there has ever been, which is
  where the stars go; and the thank you sits on the end of it rather than
  on a line of its own because that is what keeps a morning of slips on
  the same five sheets of paper it always took. Five lines, as before.

  **The stars are scattered, not spaced.** A field of them is a few large
  and open, more of them small and solid, specks between, the gaps
  uneven, and no two slips alike: a plate of the Pleiades rather than a
  row of asterisks. Each is sized and coloured on its own, some in the
  slip's colour and some in grey. The scattering comes from the slip's
  place in the pile and the length of the name, never from
  `Math.random()`, so a reprint at eight o'clock is the print she had at
  four. **Nothing inside a box stands taller than 12 point**, because a
  star taller than its line grows the slip, and a slip that grows costs
  her another sheet of paper.

  **The white space at the foot of a page is filled**, with up to four
  wide lines of stars, each starting somewhere else across the page. They
  go below the last box on a page, never between two boxes, where she
  cuts. The title has a line of them under it too.

  **The box is coloured by the job**: guides blue, the panel green, the
  door orange, a hand-off purple. It is decoration first, but a printed
  pile also sorts itself by eye. On a black and white printer every box
  comes out as a light grey box, which is the slip it always was.

  The stars are written in the source as code points
  (`String.fromCharCode(9733)`), never as characters: these files are
  pasted into the editor by hand and anything that is not plain ASCII
  corrupts on the way in.

  **No slip is cut in half by the end of a page.** Google does not tell a
  script where a Doc will break, so each slip's height is worked out
  before it is laid down - a line stands about half as tall again as its
  type, a hand-off runs to two lines because it always wraps, and then
  the padding, the border and the small blank paragraph between boxes -
  and a slip that would hang off the bottom starts the next page whole.
  They are printed to be cut up, and half a slip is no use to the child
  whose locker it is. The arithmetic was checked against the real thing:
  a slip measures 110 points and a page holds five.

  **A tour guide is told who they are walking with**, on the slip and in
  their own email, because finding out in the cafeteria on the morning is
  half the fun gone. Guides only: a panel and a greeting crew are a group
  of people standing in one place, and naming the rest of them is a list
  nobody needs. A guide walking a family alone is told nothing, rather
  than told about nobody.

## When no menu appears at all

A paste that stops part way through is the one failure with nothing to
read: Apps Script cannot compile the file, so `onOpen` never runs, no
menu is drawn, no dialog opens, and nothing anywhere says why. It looks
exactly like "the button is gone".

Two things make it findable:

- **App.gs ends with a marked last line**, a comment block headed THE
  LAST LINE OF App.gs followed by `endOfApp_()`. If that is not the last
  thing in the editor, the paste did not land whole: click into the file,
  select all, paste again over the lot, save. **Check This Script** lists
  that function among the parts it checks, so a file that is whole says
  so.
- **Running `onOpen` by hand from the editor** draws the menu there and
  then, and prints the real error when it cannot: a syntax error with a
  line number for a half-paste, an authorization prompt where the browser
  is signed in to the wrong Google account.

## Is the editor running this script?

A build stamp only says what the last line of the paste said. If an older
copy of App.gs is still in the project, in another file or pasted below
this one, Apps Script keeps whichever definition it reads last, so the
stamp can read new while the code that runs is old. Nothing about that is
visible from the outside, and it has cost a morning's work.

**Check This Script** therefore asks each part of the script for its own
source and looks in it for something only the current version contains.
Where any part comes back old it says so, lists which parts, and gives the
cure: delete every file in the editor but App.gs and Data.gs, click inside
App.gs, select all of it, paste over it, save, reload the spreadsheet.

Saving is built not to depend on it. The dialog sends which place it means
as well as who was standing in it, and the place wins where the name has
moved on, so a change cannot be dropped over a name that no longer
matches.

## When the failure is not the script's

Google answers a dialog's question with **"a server error occurred while
reading from storage. Error code PERMISSION_DENIED"** when the browser is
signed in to several Google accounts and the dialog is running as the
wrong one, or when the script's permission has lapsed. Nothing in the
script causes it and nothing in the script can fix it.

Printed on its own it reads like the script is broken with nothing to be
done, so every dialog recognises that message, and the two others of its
kind, and prints what to try under it: reload the spreadsheet, then open
it in a private window signed in only as the account that owns it, and
failing that re-authorise from Extensions, Apps Script. Any other message
is printed exactly as it arrives.

**Check This Script** also says which account the script is running as and
which file it is bound to, since that is where a wrong-account mix-up
shows.

## The check in sheet

**Make a Check In Sheet** takes what she copies out of Ravenna and gives
her two columns to stand at the door with: the student, and the parent or
parents, both written first name first. Everything else in the paste goes.

What comes over is a whole table row per family, tabs and line breaks and
all:

    Helmacy, Maren
    M      2: Helmacy, Sarah, Helmacy, Lou   272 Sixth Avenue   Sep 13, 11:04 PM

which becomes

    Student          Parent(s)
    Maren Helmacy    Sarah Helmacy and Lou Helmacy

Tabs and line breaks are both just edges between pieces, since a paste out
of a browser table uses each of them somewhere. A piece is used only when
it can only be a name: anything with a digit or an @ in it is an address,
a date or an email address, so it is passed over rather than turned into a
person. The parent group announces itself with a count ("2: ..."), and
where it does not, a run of four or more names beside a student is taken
as theirs. Parents are read two at a time, "Last, First", so parents with
different surnames come out right.

The dialog shows what it read before anything is written. Where the count
Ravenna gives does not match the names that came over, or a family has no
parents listed at all, it says so by name rather than quietly dropping
them.

It comes out as a **Google Doc**, not a tab, because it is read standing
at the door with families arriving: the table runs the full width of the
page, the names are set at 16pt, and the rows are given whatever height is
left over, so three families fill the page instead of sitting in the top
corner and twenty run on to a second one. Portrait by default, with a tick
box for sideways where the names are long. There is no orientation to set
on a Document, so landscape is the page's two measurements the other way
round.

## Emails

Two audiences, on separate schedules.

### Teachers and advisors - two sends

    the day before     8:30 AM
    the morning of     7:45 AM

Counted from the tour, not from a Wednesday. A Wednesday tour writes on
Tuesday at 8:30 and Wednesday at 7:45, as it always did; a Tuesday tour
writes on Monday and Tuesday, at the same hours.

Every ambassador on the Tour Tracker is treated the same, whatever the
job - a panelist gets their own email, their advisor hears, and so does
the teacher whose class they walk out of.

Three things are covered each time, and a person who is more than one of
them hears once:

- the advisor - "your advisee(s) are out", with the job and the hour
  they have them back, which is that job's own end and not the tour's: a
  greeter is back at 8:45, a guide at 9:05
- the teacher whose class the student is missing - worked out from the
  student's split, not their homeroom
- the teacher whose class is receiving visitors

### Students - two sends

    the day before    12:00 PM
    the morning of     7:45 AM

One round: the student's own job, and to be in the cafeteria at 8:25,
or 8:15 where they are on a greeting crew. A greeter reads 8:15 whatever
else they are down for, because the hour each student is told is the
start of their own earliest job: somebody on the door and on the panel
comes at 8:15 and stays until 9:05.

It also says **"You do not need to bring anything downstairs. You can go
to your locker after the tour."** which is the slip's line in full.

No route number: they are handed their route on paper on the morning,
and a number in an email the day before only confuses them. The locker
slips leave it out for the same reason.

### How the wording adapts

The same message goes out on two different days, so it never says a
flat "today". It reads Today, Tomorrow, or the weekday by name, worked
out from when it is actually being sent. Which is also what makes a tour
on any day of the week read correctly.

### Following the tour, not the weekday

Each of the four sends has a function of its own and **runs every day**,
and when it runs it looks for the tour it belongs to: the morning-of
sends want a tour today, the first sends want a tour whose day before is
today. On a day with no tour to write about, nothing is sent and nothing
is said. Nothing has to be switched over when the day of a tour changes.

Which day it is reads off the tour's own date, so what it is for never
depends on the minute Google happens to run it at.

- **A Monday tour's first send goes out on the Friday**, because the day
  before it is a Sunday and nobody reads a Sunday email. The wording
  follows the day it is really sent, so it says "Monday, November 9"
  rather than "tomorrow".
- **A week with two tours in it gets both.** Every tour date on the
  tracker is looked at, not only the next one, so a Tuesday tour and a
  Wednesday tour share the Tuesday morning: 7:45 is the Tuesday tour's
  and 8:30 is the Wednesday tour's.
- Turning the reminders on **replaces** whatever was installed before,
  the old Tuesday and Wednesday triggers included. **Check This Script**
  says which sends are on and warns if any of the old pair are still
  there.

### Timing in practice

Apps Script takes whole hours, so the times that are not on the hour use
`nearMinute`, and Google runs every time-based trigger within about
fifteen minutes either side of the time asked for. So:

    the day before, 8:30 AM  ->  roughly 8:15 - 8:45 AM
    the day before, noon     ->  roughly 11:45 AM - 12:15 PM
    the morning of, 7:45     ->  roughly 7:30 - 8:00 AM

The first two are three and a half hours apart, so the teachers always
hear well before the students. The morning-of send is the tight one: at
the late end it arrives 8:00 AM, still twenty-five minutes before
ambassadors are due in the cafeteria at 8:25.

### One email per teacher

A teacher hears once, however many ways the tour touches their class.
A double period is the ordinary case: the same teacher loses a student
at 8:25 and gains a visiting family at 9:06, and hearing about it twice,
under two subject lines, is how a teacher stops reading these.

One email carries whichever of four sections apply: students walking
out, that teacher's own advisees, a visiting family walking in with an
ambassador, and a visiting family joining a 5th grade language class.
The subject follows suit:

    out only    Student Out of Your Class - Wednesday, October 7
    in only     Student Visitor in Your Class - Wednesday, October 7
    both        Your Class and the Middle School Tour - Wednesday, October 7
    advisee     Advisee on Tour Duty - Wednesday, October 7

The out-of-class email no longer says "please expect a visitor as
well". It was telling the wrong teacher: the guide is pulled out of the
8:25 class and walks the family into the 9:06 one, which is usually a
different room. Only the teacher who actually receives them is told.

**Advisees are a section of that one email, not a second email.** A
teacher who also advises somebody on the tour was getting two, off two
subject lines, often with the same name in both. Now the advisee section
sits in the same email, under the subject about their own class, because
what they have to plan around is the class. An advisee the email already
names, because that teacher is losing them from a class, is not tabled
twice: a line says "Camille Bedeau is your advisee as well." An advisor
who teaches none of their advisees that morning still gets an email of
their own, under the subject that email always had, because there is
nothing to join it to.

The summary counts it the way it counts a visitor arriving: the merged
email is one class teacher's email, and "3 of those with an advisee in
it" says how many carried the section. Only emails that are one message
each are added into the total, so the number always matches what went.

**A pass off is not an absence.** Being handed a family does not take
that student out of anything: they are sitting in their own class and
the family comes to them. So Pass Off carries no out-of-class hours, no
teacher is told they are missing, and they appear only as the student
sitting with the visitor.

### Two commands, not one

**Test Emails...** and **Send Emails Now...** are separate menu items.

Nothing in Test Emails can reach a student or a teacher: every message
goes to her, whichever button she presses. It holds the whole postbag
for a day and the one-of-each-job samples.

Send Emails Now is the real thing and only the real thing. There is no
tick box to forget. It will not send anything until she has pressed
**Show me who would get these** and read the actual list, by name and
address, of every message that is about to go. The send buttons are
disabled until she ticks that she means it, and they say how many are
going: "Send the 11 student email(s)".

That list is produced by running the real send with nothing allowed out
(`DRY_RUN_` on the one function every message passes through), so the
preview cannot drift from what actually happens.

### Testing them

"Send Emails Now..." opens with **Test** ticked. Ticked, every copy goes
to whoever is running the script - or to a `Preview Email To` address on
Settings, if one is typed there - with a line at the top naming the
address it would really have gone to. Nothing reaches a student or a
teacher. Untick it to send for real.

A test runs **both sends**, each worded for the day it goes out, so one
click shows everything that will really arrive:

    [TEST - Students, the day before at 12:00 PM] Your Tour Job - Tomorrow
    [TEST - Students, the morning of at 7:45 AM] Your Tour Job - Today

**Every email the day before** and **Every email on the morning** are
two buttons of their own, named for where they sit against the tour
rather than for a weekday. Each sends the whole postbag for that send to
her and nowhere else: students and teachers together, one email per
person, no sampling. It is always a test whatever the tick boxes above it say. The
result is one summary, broken down by who would have heard:

    13 to ambassadors
    1 to advisors
    1 to the teachers whose class they walk out of
    1 to the teachers whose class they walk into

Asked for a send that has nothing in it, it says so rather than sending
nothing quietly.

**Every one of them** is a second tick box beside Test. Still a test,
still only to her, but one email per person rather than one per job, for
reading what one particular student or teacher gets. On a four-family
tour that is 27 student emails against 9.

A test sends **one example of every job**, not one per person, and it
does so for each kind of reader: the student, their advisor and their
class teacher, plus one host teacher. That is repeated for both days,
so the Tuesday and the Wednesday wording of each can be read side by
side. An email goes out only where it carries a job not shown yet, so a
Lobby Greeter's teacher hears once and a Tour Guide's teacher hears
once, rather than every teacher in the school hearing.

Who would have been skipped for want of an address is still worked out
for everybody and still reported, so the test says what a real send
would do without filling her inbox with the same message thirty times.

### The roster

Every send, test or real, and both automatic teacher sends, also build a
Google Doc and mail her the link:

    7 ambassadors on duty. 6 name tags to count out, 4 route sheets to hand out.

    Touring
    Student            Name tag  Route   Role                                   Class teacher  Advisor
    Route 1 - Sam Visitor
    Aurelia Walker     [    ]    [    ]  Tour Guide for Sam Visitor (route 1)    Jeremiah      Marco
    Avery Griffiths    [    ]    [    ]  Tour Guide for Sam Visitor (route 1);   Chantilly     Dan
                                         Table Greeter
    Route 2 - Robin Visitor
    Blake Glenn        [    ]    [    ]  Tour Guide for Robin Visitor (route 2)  Elizabeth     Luis
    Camille Bedeau     [    ]    [    ]  Tour Guide for Robin Visitor (route 2)  Oliver        Oliver

    Panel and greeters
    Student            Name tag  Route   Role                      Class teacher  Advisor
    Afia-Kusiwaa Twum. [    ]            Panelist; Lobby Greeter   Lila, Eliza    Eliza
    Aksel Ozturk       [    ]            Lobby Greeter             Brian          Rohan
    Ama Bediako Whyte                    Pass Off for Sam Visitor  Elizabeth      Brendan

One line per ambassador on duty, so the office has in one place what the
emails only say one person at a time. The 5th grade buddies are not on
it, the same as the emails.

**It is read in the order the morning happens in, not down the
alphabet.** The tours come first, each pair of guides under the family
they are walking and in route order, with the family on a shaded line of
its own, because that is how she ticks it off and how she sees who is
touring whom. Two children she has put on one pair of guides are one
family here, both names on the one heading. Then the panel and the crews,
in that order: panel, door, table, and anybody who is only being handed a
family at the end.

**Somebody who is guiding and greeting is in the tours**, once, with both
jobs beside their name. One student can hold several jobs now, and the
roster never lists anybody twice: it puts them where she will look for
them.

**The class visits are at the bottom of it**, the same morning the other
way round: by family rather than by ambassador, because that is how the
9:06 handover is read out and how she sees which rooms to expect visitors
in. All three shapes are in the one list, and so is a family nobody has
been picked for yet, which is the line she needs to see:

    Class visits at 9:06 AM
    3 of 4 visiting families are settled.

    Visiting student  Goes with                     Class               Teacher
    Sam Visitor       Blake Glenn                   Humanities in M107  ES/SdB
    Lee Visitor       Aksel Ozturk (pass off)       PE in TSAC          BR
    Kit Visitor       Alexander Rogoff (5th grade)  Spanish in M209     Mary Katherine
    Nia Visitor       nobody yet                    -

**A box for each of the two things handed out by hand**, printed empty to
be ticked with a pen: their name tag, and, for a tour guide, their route
sheet. Both are counted out the afternoon before and this is the one
sheet that already lists everybody on duty, in one line each. The heading
says how many of each. Somebody who is
only being handed a family at the end gets a line but no boxes at all:
the guide hands them their own tag at the door, with the route and the
clock. Nobody but a guide is given a route sheet, so nobody else has that
box either.

**Print the Tour Roster** on the menu builds it on demand, for the same
reason the other two printouts have buttons: it is wanted on paper on the
morning, not only in an inbox the night before.

### Name tags

**Print Name Tags** builds the sheet she used to make by hand in Pages,
to the same measurements taken off that document: eight tags to a page,
two across and four down, boxes of 3.75 by 2.5 inches, every tag centred
in its own box, in **Times New Roman, 28 point for the name and 20 point
for the line or two under it**, never bold and never italic. The grid is
a borderless table, so a page out of this prints over the same label
stock as the ones already in the drawer, and a part-full last page still
has its eight places so the boxes land on the labels.

**Eight to a page, always, and never more.** Four rows of 2.5 inches is
exactly ten, which with half-inch margins is the whole sheet and nothing
to spare, so any stray line pushes the last row onto a second page and a
sheet of labels is thrown away. Three of them are taken out:

- the empty paragraph a cleared Document always keeps, which sat above
  the grid (`dropBlankTop_`, now used by every printout);
- the empty paragraph Docs puts after a table, which cannot be removed
  between two tables without them running together, so it is left at one
  point with no space around it (`squashBlankAfterTable_`);
- the paragraph a page break sits in, squashed the same way.

The foot margin is a quarter inch rather than a half for the same reason.
That leaves 721 points of page used out of 738, and `t102` measures it:
if anything ever grows enough to carry a row over, the test fails before
the labels do.

Three kinds of tag:

- **An ambassador on duty**, which the script fills in itself from the
  tour date: their **first name**, the way her own sheet reads, and their
  grade under it.
- **A parent**, typed in: first name and last name on top, then their
  child by **first name only** and the grade **short**: "Theo, 6th". The
  child's last name is the parent's own, two lines above it, and the
  whole of a badge has to be read across a lobby, so a full name typed
  into the box still comes out short. **As many children as they have**,
  one to a line, added a child at a time with "Another child for this
  parent": a line each rather than one long line, so three of them still
  read at arm's length, and four lines of a 2.5 inch box is 88 points of
  180. A tick for **current LREI parent**
  adds a line saying so underneath; untick it and the line is simply not
  there. The wording of that line is **Current Parent Line** on Settings,
  so "Current LREI Parent" or "Current LREI Family" is one cell.
- **A student**, typed in: a visiting child, or anybody the tour date
  does not know about. **First names only on a student tag**, as her own
  sheet has always had, so a whole name typed into the box prints as the
  first name alone.
- **Anybody else**, typed in: a name and whatever goes under it. This is
  the one that prints exactly what she types, both lines, because it is
  for anybody at all.

A grade typed as "6" prints as "6th Grade", and "6th" on a parent's line.
**Only a plain number is turned into a grade.** The school's own names
for a year are not numbers and must never be read as one: the 4s stay
the 4s, not the 4th grade, and K stays K. Anything she writes out
herself is left exactly as she wrote it.

The redirect works inside `mailOptions_`, which every message is built
by, so a send cannot get past it - and it is cleared in a `finally`, so
a test run that fails part way cannot leave the next real send pointing
at the wrong place.

### Who they come from

Whichever account authorizes the script and switches the triggers on, so
setup must be done signed in as mhelmacy@lrei.org. Display name and
Reply-To are both set on the Settings sheet.

A tour that has not been staffed yet is skipped rather than mailed to
nobody, so staff the tour before Tuesday morning for the first send to
go out.

## Basic info sheets

Nothing to do with a tour. When she processes applications she downloads
the basic info sheets out of Ravenna, one page per applicant, and before
printing them she writes the same lines in the empty space under the
siblings:

    Marital Status:
    Tour:
    PI:
    Assessment:
    FA:
    SIB:
    Notes

She used to put those on a page at a time in Adobe. **Middle School
Tours > Basic Info Sheets...** does it instead: she drops the download
into the dialog, sees the first page as it will print, and saves the
marked up file to her Drive.

**Her page is not rebuilt, it is written on.** The photograph, the
headings and the layout come through exactly as Ravenna made them, which
is the whole point: a sheet the admissions office recognizes.

Apps Script cannot write on a PDF, so the work happens in the dialog,
in her own browser, where it can:

- **pdf.js** reads where the printing on each page runs out, ignoring
  the header and the footer URL, and that is where her lines start.
- **pdf-lib** draws them, left-aligned with the printing above and in
  the same hand on every page.
- Both are pinned to a version, so an update to either cannot change
  what her sheets look like. If the school network will not reach them,
  the script fetches them itself and hands them to the dialog.
- A page with more on it than usual leaves less white space, so the
  lines are set smaller rather than written over the printing.

The file is read in her browser and goes nowhere until she presses save,
and then it goes to her own Drive, named after the download with
"- marked up" after it.

**One file per child, in a folder she can work from.** "Save one file
per child" takes each page out of the marked up download as a file of
its own, named for the child and their grade ("Charlie Bergman
6th.pdf"), and puts it in **Basic Info Sheets** (the folder is named on
the Settings sheet) under a folder for their division: **5th-8th**,
**1st-4th** or **Pre-K and K**. A child the tabs do not have goes in
the folder itself.

**The folders are made the first time she saves**, not when the script
is pasted: "Basic Info Sheets" if she has no folder of that name, and a
division folder inside it as each is first needed. A folder of that
name she already has, anywhere in her Drive, is the one used; where she
has two, pasting the folder's link into that setting says which. Her
Drive is only ever added to, never tidied or emptied.

Nothing about the page changes: it is the same PDF, one page of it, so
she can write on it while she is on the telephone and print it
afterwards.

**Or a Google Doc to type on.** "Save as Google Docs to type on" makes
one doc per child in the same folders, named the same way. The printed
part of the Ravenna page goes in as a picture, cropped to where the
printing stops, so nothing about how it was laid out can shift; her own
lines go underneath it as text, with the relationship status and the FA
already typed in. She types the tour, the interview and the assessment
into it while she is on the telephone, and prints it. A doc already in
the folder is left exactly as it is, the same as a sheet. **A sheet already in the folder is left exactly as it is**
and reported as left alone, because the one in there may be the one she
has been writing on. "Save the batch as one file" is still there for a
single file of the lot.

**The dialog is opened loose**, not on top of the spreadsheet, so she
can carry on in the sheet while it saves, and the saving runs three at
a time rather than one after another: forty children take under half a
minute rather than a minute and a half.

**It cannot run with the window closed.** The marking up happens in the
dialog, because Apps Script has no way to write on a PDF, so closing
the window ends it. Nothing is half written: the children already saved
are whole and the rest are simply not there. Dropping the same file in
again and pressing the same button skips what is already in the folder
and finishes the rest.

**Two of those lines fill themselves in.** Marital Status and FA are
columns she keeps on the processed tabs now, so there is no sense
writing them again by hand. Each page of the download says which child
it is about, in the line under the printed-at stamp, and that name is
looked for across the division tabs: a page whose child is found prints
"Marital Status: Married" and "FA: No", and every other line stays
blank, which is the point of them. A child who is not on a tab, or a
tab with neither column, simply prints the blank lines as before.

Which line gets which is read off the line itself, by the words in
front of its colon, so her wording stays hers. The two go by any of
their names at either end: a column called **Relationship Status**,
Marital Status or Married fills a line called either, and FA or
Financial Aid likewise.

The wording and the size are hers, on the Settings sheet as **Basic Info
Sheet Lines** (one line to a bar) and **Basic Info Sheet Size**. She can
change them in the dialog for one batch, or save them as her own.

Because the finished file is saved to Drive, this is the first thing in
the script to need Drive itself, so the next run after pasting it asks
her to allow that.

### When the letters go out

The letter asks the family to telephone her, so it should land when she
can pick the telephone up. With "Send them from here" chosen, the dialog
reads her calendar and offers a few times, each with its reason:

    Now. They go as soon as you press the button.
    tomorrow at 11:55 AM   straight after three back to back meetings,
                           with an hour clear after it, and nothing
                           until 1:00 PM
    Thursday at 9:30 AM    7 hours clear to start the day, and nothing
                           else booked
    At a time I pick.      [a date and time box]

**What counts as busy** comes from three places: her own calendar, the
calendars named in Settings under **Other Calendars** (the MS
interviews one), and anything on any other calendar she can see whose
title matches **Also Busy If Title Says** ("with Maren"). An all-day
banner is not busy, nor is a meeting she has declined, and the same
meeting on two calendars counts once.

**What makes a time good:** a clear run of at least **Shortest Free
Run** minutes (45) inside **Calling Hours** (9:30 AM to 5:00 PM, which
are the hours the letter itself names, because the letter reads them
from the same two settings), ten minutes after whatever came before
it, rounded to the next five. Coming out of a block of meetings run
together counts for a great deal, since that is the hour she can
answer; more than two hours clear counts for little more than one. One
suggestion a day at most, so three suggestions are three real choices,
and never a time that has already gone.

**How many go at once is hers.** Beside the button is a box: leave it
empty and every family ticked hears from her, put 5 in it and the first
five do, with the rest still ticked and waiting when she comes back. It
says what it is about to do ("The first 5 of the 12 ticked, leaving 7
for next time") and what it left behind afterwards. Every letter is a
telephone call to answer, so a batch she can get through beats a batch
that goes out in one go.

Picking one holds the send: the families as they are at that moment,
the ones she typed in included, are kept and a one-off trigger wakes
the script at that time. The dialog says what is waiting and can call
it off, and the trigger deletes itself whether the send worked or not,
so nothing goes twice. A test send ignores all of it and comes to her
straight away, which is what the button then says.

**Her calendar is only ever read.** Nothing is written to it, and with
no calendar to read at all the whole of her calling hours counts as
free, so she still gets times to choose from.

## Combine PDFs

A child's transcripts come down out of Ravenna a file at a time, a year
or a term in each, and what she wants on her desk is one document with
the earliest first. **Combine PDFs...** on the Process and Schedule menu
takes the pile and makes that file.

She drops the files in. Each one is read in her browser: how many pages
it has, and the words on its first page. The order is then worked out by
the script, not by the dialog, so that these rules are the ones the
tests hold down:

- **The school year, off the file name.** `2023-2024`, `2023-24`,
  `2023/24`, or a plain date. The name wins over the page, because she
  is the one who wrote "Bergman 2023-2024 Grade 6" on it.
- **The first page, where the name says nothing.** A file called
  `scan0002.pdf` is placed by what is printed on it. There the
  **earliest** year on the page is taken: a transcript lists every year
  the child has been at the school, and the first of them is where that
  transcript starts.
- **The grade, where nothing names a year at all.** Pre-K, then
  kindergarten, then 1 to 12. A grade is only read where the word grade,
  `gr` or `g` is beside it, because a K on its own is somebody's middle
  initial as often as it is the kindergarten. `Pre-K` is taken on its
  own, since nobody is called that.
- **The term inside a year.** Fall, winter, spring, summer, and the
  quarters, trimesters and semesters that mean the same thing.

**It sorts on one thing, whichever the files agree on**, and says which:
the year where two of them name different years, the grade where two of
them name different grades, and otherwise nothing at all, which leaves
the pile in the order she picked it and says so on the screen. **A file
it cannot place waits at the end** rather than landing somewhere
misleading in the middle, and is listed as one to look at.

Then the list is on the screen, a row per file, with what was found on
it and its page count, and up, down and out beside each one. **Nothing
is decided for her that she cannot undo before the file is made.**

The file itself is put together in her browser with pdf-lib, every page
of every file in the order on the screen, with nothing inside the pages
touched. It saves into **Combined Transcripts** (or whatever Settings
says under `Combined PDFs Folder`), named for what the file names have
in common: `Bergman_Charlie_Grade 5.pdf` and `Bergman_Charlie_Grade
6.pdf` give "Bergman Charlie transcripts", with the label word on the
end cut off. There is a Download button beside it, for when she wants
the file rather than a link.

**A file of that name already in the folder is never written over.** The
new one is numbered and the dialog says that is what happened: she goes
through these and writes on them.

The two PDF libraries are the ones the basic info sheets use, loaded the
same way: from the internet if the school network reaches it, and from
the script itself if it does not.

## Process and Schedule: the applications spreadsheet

Three of the things in this script have nothing to do with a tour: the
basic info sheets, the pile of transcripts and the scheduling letters.
They belong with the applications, in the spreadsheet the **application
data formatter** fills, not in the ambassador one.

So there is a third file, **`build/Process.gs`**, pasted on its own into
that spreadsheet's script editor. Its menu is **Process and Schedule**:
Paste Applicants In, Basic Info Sheets, Combine PDFs and Scheduling
Emails, plus "Make a Settings Tab".

**It is not written by hand.** `tools/make_process.py` reads
`build/Data.gs` and `build/App.gs`, starts from those dialogs,
follows everything they call until nothing is left over, and writes the
result with a menu of its own. One source, two pastes. Two lines read
differently there, and the build stops if either stops being in the
source: the applicants link is blank (the processed tabs are beside it,
not across a link), and the sender name is LREI Admissions rather than
the tours one.

**It adds nothing to her spreadsheet.** The families are read off the
processed tabs, the parents she types in are written beside the child on
the tab they came from, in columns made at the end of that tab where it
has none, and a child the tab does not have yet is added to the end of
it. No Applicants tab, and no Settings tab either: every setting answers
from its own default until she asks for the tab from the menu, and only
then is one made.

The same code runs in both places, so a tab named for a division is
found whether it is on the spreadsheet the script is in or on one it
reaches by link, and a link that points at the spreadsheet it is already
running in is read as no link at all.

## The tests

    sh tests/run.sh

Node only, no browser and no Google account: `tests/mock.js` stands in for
the Apps Script services and records what the script did, and each test
loads `build/Data.gs` and `build/App.gs` as they are, so what is tested is
the text that gets pasted into the editor. `tests/README.md` says what the
mock records.

They lived in `/tmp` until a container restart wiped them, which cost most
of the suite: what the transcript still held was recovered, the mock was
rebuilt, and all of it is in the repository now, which is the only place
it survives. A change and the test that covers it are committed together.

## Still needed from the office

- `Gender` for all 31 ambassadors - not present in any file supplied.
- Teacher email addresses on the Teachers sheet; names and initials are
  filled in automatically. Nothing sends without these.
Ozzy Gutmann is Oscar Gutmann - confirmed by the office and corrected,
so all 31 ambassadors now match the roster.
