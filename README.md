# BYHConnect partner demo

A static Angular 22 app for Book Your Hour partners: hotels, homestays, restaurants, cafés, bars, event halls,
movie theatres, seminar halls and sports stadiums.
All data is made up and saved in the browser. There is no backend.

## Run it

Needs Node.js 22.22.3 or later in the 22 line, or 24.15 or later.

```bash
npm ci
npm start            # http://localhost:4200
npm test             # unit tests of the app
npm run test:layout  # unit tests of the layout library
npm run build        # static files in dist/byh-partner/browser
npm run test:browsers # tests of the built app in Chromium, Firefox and WebKit
```

These commands build the layout library in `projects/byh/layout` first, because the app uses its built files.
After a change to the library, run `npm run build:layout`. A running `npm start` picks it up.

Open `/layout-demo` to try the layout library without an account.

To host the build, serve `dist/byh-partner/browser` and send unknown paths to `index.html`.
`vercel.json` does this on Vercel.

## Demo accounts

Choose one on the sign-in screen. Partners and staff have no passwords.

| Account      | Role                                                                                          | Try                                              |
| ------------ | --------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Anjali Nair  | Owner of stays, restaurants, a hall, a cinema, a seminar hall and a stadium                   | Switch property at the top of the menu           |
| Rahul Das    | Front desk at the hotel, a restaurant, the hall, the cinema, the seminar hall and the stadium | Check in a guest. Prices and payments are hidden |
| Meera Thomas | Book Your Hour staff                                                                          | Approve a listing, or settle a dispute           |

The super admin signs in at `/admin/sign-in` with `admin@bookyourhour.example` and the password `demo-admin`.
Any other account can sign in by typing its email under **Or use another email**.

To see the whole path, sign in as Anjali, finish the Vembanad Lake Villa draft and send it for review.
Then approve it as Meera. **Reset demo data**, under your initials in the top bar, brings the samples back.

Codes are simulated: email and mobile verification always uses `2468`. Actions marked "Demo" stand in for the guest.

To see a suggested description, open a listing's **Basic info** step and choose **Draft with AI**.
The partner edits the draft, then uses or discards it. Guests see nothing until the listing is saved.

## Languages

The app is in English, Hindi and Malayalam. The menu with the language's name, in the top bar and on the sign-in page, changes it.
The browser remembers the choice, and the page loads again, because every text is translated once, when the app starts.
There is one build for all languages.

Texts use Angular's own tools: the `i18n` attribute in templates and `$localize` in code.
The translations are in `src/locales/hi.json` and `src/locales/ml.json`, by message id.
The layout library has its own in `projects/byh/layout/locales`.

After you add or change a text:

1. Run `npm run build`, then `npm run test:translations`. It lists each missing or unused id with its English text.
2. Add those ids to both files. Keep placeholders such as `{$INTERPOLATION}` as they are.

A text without a translation shows in English. The same check runs on every pull request.

- **Choices that are saved**, such as "Hotel" or "Free WiFi", stay in English in the data. Show them with the `term` pipe or `term()`, and add new ones to `terms.ts`.
- **Counts** go through `countOf(3, word)`, because Hindi and Malayalam do not add an "s".
- **What people write** stays as they wrote it: names, descriptions, reviews and notes. So do entries in the activity log, in the language they were saved in.
- **Messages to guests** stay in English, because the guest's language is not known.

To add a language, add its file, then name it in `core/language.ts`, `core/models.ts` and `LANGUAGES` in `core/data/translations.ts`.

## Importing a listing by link

Sign in as Anjali, choose **Properties**, then **Add a property**, and paste a link such as `https://www.airbnb.co.in/rooms/12345`.
Airbnb links give a sample villa or homestay. Booking.com, MakeMyTrip, OYO and Goibibo links give a sample hotel.
The partner unticks what they do not want, then checks and saves each step. A link containing `private` shows what happens when a page cannot be read.

The super admin adds, removes and switches off these sites on **Partner websites**.

The demo never contacts those sites. `ListingImportService.fetch` returns the samples in `sample-listings.ts`.
In the real app the server must do the reading, only for domains on the partner websites list, and only with each site's permission:
the terms of Airbnb and Booking.com restrict automated collection.

## Super admin

The super admin owns the app and has pages for:

- **New registrations.** A business registers at `/register`. Its owner can sign in once it is approved.
- **Vendors.** Add, suspend, remove or restore the owner of a hotel, restaurant or hall, and switch features on or off for them.
  Suspending takes live listings offline, but the team can still look after open bookings. Removing also ends their sign-in,
  and has to wait until no bookings are open.
- **Listing reviews.** Approve a listing, or send it back with comments.
- **All bookings.** Search every vendor's bookings, correct the guest or the date, or cancel and choose the refund.
- **Support tickets.** Questions from guests, from open to in progress to resolved, with replies and private notes.
- **Tokens, guest notifications, help and legal pages, account requests.** See [Guest care](#guest-care).
- **Refunds and disputes.** Complaints from guests and vendors, private notes, and a decision with or without a refund.
- **Payments.** What guests paid, what each property is owed after commission and GST, and payouts. A payout only records a transfer made at the bank.
- **Guests.** Everyone with a guest account. Block one to stop new bookings and reviews. Bookings already made still stand.
- **Vendor plans.** Paid tiers. A vendor's plan switches its features on, and owners ask for another plan on their **Plan** page.
- **Homepage and coupons.** Banners, featured listings and codes for the guest app, with dates and a preview for any day.
- **Guest reviews.** Reviews that vendors reported, and all others. A hidden review leaves the rating too, and can be put back.
- **Document expiry.** FSSAI licences and leases that have ended or end soon, with a button that reminds the vendor.
- **Announcements.** Notices to all vendors, to one kind, or to chosen ones, with who has read them.
- **App settings.** The table hold, the time to accept and to pay, when document alerts start, taxes and price rules, cancellation policies, ticket rules, amenities, property categories and cities.
- **Theme.** The colours of the whole app, from a ready-made pair or any two of your own.
- **Commission and tax.** The default commission, the GST on it, and a rate of its own for any vendor.
- **Reports.** App payments, commission and bookings by month, city and vendor, with a CSV download.
- **Users.** Everyone who can sign in, their roles, and whether their sign-in is on.
- **Staff permissions.** What each member of staff can see and change. The areas are in `core/data/access.ts`.
- **Activity log** and **My account.** Sign-ins, failed sign-ins and changes, by person.

The switchable features are in `core/data/features.ts`. Pages use `featureGuard`, and menus use `feature` in `nav-items.ts`.

Staff use the same pages, limited to what a super admin allows. Only super admins can change permissions or Book Your Hour accounts.

### Rules behind the settings

- A changed limit applies from now on. Bookings already made keep their hold and deadline.
- Cancellation policies are kept as dated versions, so a booking keeps the terms it was made with.
- A policy or type that is switched off, or an amenity that is removed, stays on listings that already use it.
- Document alerts start 30 days before the end date. Nothing is suspended by itself when a document ends.
- A vendor can report each review once. Notices appear in the app only.

To try them, sign in as Anjali and open **Reviews** to report one, then hide it as the super admin.
Block **Demo guest** under **Guests**, and the demo buttons that book as a guest are refused.

### Plans and coupons

- The plans (Starter free, Growth ₹999, Premium ₹2,499 a month) are samples in `core/data/plans.ts`. No fee is collected.
- A feature is on when the plan includes it. A switch made by hand on a vendor's page wins until the vendor changes plan.
- Changing what a plan includes reaches every vendor on it at once. A plan in use cannot be removed.
- A request from an owner changes nothing until it is approved. The vendor gets a notice with the answer.
- Coupons work at every vendor, and Book Your Hour pays the discount. The demo's room and hall bookings take them, and count each use.
  A code needs a payment in the app and does not work on tickets.
  The checks are in `tryCoupon` in `core/data/homepage.ts`, and the real API must repeat them at payment.
- A banner is hidden while its coupon or listing is not available. A featured listing is left out while it is offline.

To try plans, sign in as the super admin and answer the request from Highrange Stays under **Vendor plans**.

### Prices and rules of a vendor

An owner or a manager sets these for each property on **Prices and rules**, and switches each one on or off.
The values stay when a rule is off.

| Rule              | For         | Starts at                                      | Off                            |
| ----------------- | ----------- | ---------------------------------------------- | ------------------------------ |
| Late check-out    | Stays       | 10% of the nightly rate an hour, up to 6 hours | Not offered                    |
| Extra nights      | Stays       | Up to 7 at once                                | Not offered                    |
| Time to pay       | Stays       | 2 hours after the property accepts             | Until the booking ends         |
| Shorter events    | Halls       | 40% of the day rate, or 60% for half a day     | Every event costs the full day |
| Extra hours       | Halls       | 10% of the day rate an hour, 12 hours in all   | Not offered                    |
| Advance           | Halls       | A third, rounded up to ₹1,000                  | All paid at the venue          |
| Table hold        | Restaurants | ₹200                                           | No payment                     |
| Changing the date | All three   | Only while cancelling is free                  | Until the day before           |

- The super admin's settings are the starting values for the table hold, the time to pay, shorter events and the advance.
  They reach every vendor that has not changed that rule.
- Rules are kept as dated versions, so a booking keeps the ones it was made under, also when the guest changes it.
- A table or hall booked without paying is always free to cancel. Coupons and tokens need a payment in the app, so they do not work there.
- When a guest has paid in the app, accepted extra nights or hours are held until the guest pays for them, or until the time to pay is over.
- Extra hours in a hall are paid at the venue.
- The model in `core/models/vendor-rules.models.ts` has the same shape as in the guest app. Without a backend, the two apps do not share the values yet.

To try it, sign in as Anjali and open **Prices and rules**. Then open a confirmed booking and use **Demo: act as the guest**.

### What a guest pays

Every screen reads the same saved breakdown (`Booking.price`), so the guest, the vendor and the super admin see the same sums.
The rules are in `core/data/price.ts`, in this order:

1. The vendor's promotion comes off. It must run on the day the visit starts, and only the best one counts. The vendor pays for it.
2. Tax is charged on what is left: 12% on rooms, 12.5% on halls and 18% on tickets.
3. The 5% pay-now discount on rooms, a coupon and tokens come off. Book Your Hour pays for these, and adds them back to the vendor's payout.

- The super admin changes the rates, the length of hall bookings, and the starting price and advance under **App settings**, **Prices and taxes**.
  A booking keeps the price it was made with. An accountant still has to confirm the tax rates.
- Halls take an advance in the app, and the rest is paid at the venue.
- A table takes a hold, which is set against the food bill. A promotion comes off that bill at the restaurant.
- A hotel chooses if guests pay now, at the property, or either. Guests cannot book a date before **Take bookings from**.
- Drinks ordered with tickets are added after tax, because their prices include it. Commission is taken from them like the rest of the sale.
- Tokens come off last, and only on what is paid in the app. See [Guest care](#guest-care).
- **Payments**, **Bills of guests** lists what is paid and pending, with hall balances and food bills. The rules are in `core/data/bill.ts`.
- What a guest gets back on each date is worked out in `core/data/cancellation.ts`. New listings start on the Standard policy.

To try it, sign in as Anjali, open the preview of The Marina Hotel and choose **Book** on a room.

### How money is shared

- Commission is taken from what guests pay in the app, less refunds, and not from the tax in it. Money paid at the property carries none.
- The rates (10% commission, 18% GST on it, 12% for Palm Resorts) are samples. Tax collected or deducted at source is not included.
- A booking keeps the rate it was made with. Rates are a list of dated changes in `fees`, so past amounts never move.
- What is not refunded after a cancellation is owed to the vendor, less commission.
- A refund on a booking already paid out comes off the vendor's next payout.
- Past months in Reports are sample totals. "This month so far" is counted from the demo's bookings.

## Theme, menu and top bar

- The super admin picks a main and an accent colour on **Theme**. `core/data/themes.ts` works out every other colour from them,
  and darkens a pick when text on it would be hard to read. Status colours never change.
- Each person chooses light, dark or the same as their device in the top bar, and can collapse the sidebar to icons.
  Both are kept in the browser for each account. Light is the default.
- Every colour comes from a token in `src/styles/_tokens.scss`, which holds its light and dark value. Use the tokens, not hex values.
- Both areas share `shell/app-shell.component.ts`. Breadcrumbs come from the menu and the route's `title`.
  A page about one record sets `data: { crumbs }` on its route, with a function from `shell/crumbs.ts`.

## Halls and ticketed events

Sign in as Anjali and open **The Amber Hall**.

- **Booking view** holds the space plan, the day rate of each space, and closures. Guests book each space on its own.
  Choose **Preview** to book one as a guest.
- **Space calendar** shows a week of every space. Shows with tickets on sale take their space too, so the two never clash.
- **Events and tickets** holds seat maps, events and shows. Choose **Guest preview** on a show to pick seats as a guest.
  A show keeps the seat map version it went on sale with, and an order sells all its seats or none.

The super admin sets hall durations, advances and ticket refund steps under **App settings**.
In the real app, the database must stop double sales, for example with a unique index on show and seat.

## Arrivals, tickets and drinks

**Check-in** reads the QR code of a room, table, hall or ticket with the camera, or from a photo of the code. Staff can also type the code.
The camera needs HTTPS, or `localhost`, and the person's permission.

- **Tickets.** The first scan checks the whole group in, and the second one checks it out. After that the ticket is refused.
  Entry works only on the day of the show. A second scan within two minutes asks first, because it is often the same code read twice.
- **Rooms, tables and halls.** A scan opens the booking, and staff finish the check-in. For rooms and halls it shows the ID the guest shared:
  its type, last four digits and name, or "No ID shared". The full number never reaches this app.
- **Drinks counter.** Switch to it at the top of the page. A scan there lists the drinks ordered with the ticket and does not check anyone in or out.
  Drinks can be handed over while the group is inside.
- **Drinks menu.** Halls that sell tickets, cinemas, seminar halls and stadiums each have one. Guests order up to 10 of each drink with their tickets.
  Prices include taxes, no offer comes off them, and an order keeps the prices it was made with.
- **Move to another table.** Open a table booking. It offers tables that are open, free at that time and big enough. The price does not change.

To try it, sign in as Anjali, open **The Amber Hall**, and open a ticket booking for tonight. It shows the guest's QR code, which another phone or laptop
with this demo can scan, and a **Demo: scan this code** link. The rules are in `core/data/gate.ts` and `core/data/drinks.ts`.

The QR code holds `HOURLY:` and the booking code. The real app needs a code signed by the server, so that nobody can make one up.
There is no age or licence check for alcoholic drinks yet, only a reminder to staff. That rule needs legal advice.

## Movie theatres and seminar halls

Both sell numbered seats and nothing else. An event hall also rents out its spaces.

Sign in as Anjali and open **Marina Cinemas**.

- **Movies and screens** holds the movies, with certificate, genre and poster, and the seats and usual prices of each screen.
- **Showtimes** shows a day, screen by screen. **Add showtimes** puts a movie on one screen for up to 31 days at once,
  and leaves out times that clash. Doors open 15 minutes before a show, which also keeps time free for cleaning.
- **Guest preview** there starts as a guest does: choose a day, a movie and a time, say how many seats, then tap one.
  The seats next to it are chosen too. Online sales stop when the movie starts.

Open **Kayal Seminar Hall** for seminars, workshops, conferences and talks. Each has a speaker, a room and its own dates.

In the code, a screen or a room is a `SeatMap` that is its own space, and a movie is a `VenueEvent` whose shows each name a screen.
The rules are in `core/data/event-rules.ts` and `core/data/showtimes.ts`.

These are samples until the product decides: 10 seats an order for movies and 6 for seminars, a full movie refund until 4 hours before the show,
and the event refund steps for seminars. Free seminars are not supported yet. The movies and posters are invented.

## Stadiums

A stadium sells numbered seats for matches, stand by stand. Sign in as Anjali and open **Periyar Cricket Stadium**.

- **Matches and stands** holds the matches, with teams, format and tournament, and the grounds. The sample ground has 2,588 seats in 16 stands.
- A ground is drawn as stands around the pitch, in one or two tiers. Each stand has a gate and its own rows.
  All stands share the ticket categories, and each match sets their prices. To add a stand, copy one that is like it.
- Open a match to see what each stand has sold. **Hold back** keeps the free seats of a stand off sale, for a sponsor or members.
- **Guest preview** starts as a guest does: say how many seats, tap a stand on the map, then tap a seat.
  Seats next to it in the same stand are chosen too. The ticket names the stand and gate.

In the code, a ground is a `SeatMap` and each stand is one of its floors (`LayoutFloor.stand`), so each stand's seats are drawn on their own.
The map is `layout-view/stadium-map.component.ts`. Seats are packed when saved (`core/data/seat-storage.ts`), because browser storage is small.

These are samples until the product decides: 6 seats an order, the event refund steps, and up to 40 stands of 1,000 seats in a ground.
Season passes, renting the ground and tickets without a seat number are not included. The teams, tournaments and pictures are invented.

## Guest care

**Changes by guests**

- A guest can change the date, time or party of a confirmed room, table or hall. A new booking takes the place of the old one and is confirmed at once.
  The money and tokens move with it, and the guest pays or gets back only the difference. Tickets cannot be changed.
- A guest can ask to stay longer in a room or hall, if the vendor's rules allow it. The property accepts or declines. Extra nights cost the rate of those nights,
  and extra hours what the vendor set. A prepaid guest pays the extra in the app; anyone else pays at the property.
- When a booking is confirmed, the guest gets the property's welcome note, a scratch card and a message. `BookingUpdatesService` does this for
  every change to a booking, so always save bookings through it.

**Payments and refunds**

- **Payments** in the super admin shows payments that failed or wait for the bank. Money that arrives after a booking has ended goes back to the guest.
- Each refund is followed until the guest has it. It needs attention when the bank refuses it or has had it for more than 7 working days.

**Tokens**

- One scratch card for each confirmed booking: 10 tokens, worth ₹1 each, for 365 days. A guest needs 100 to use them, and uses up to 100 on one order.
  The super admin changes these numbers. Cards must be scratched before the tokens count.
- A cancelled booking returns the tokens used on it and takes back the ones it earned.

**Notifications, help and legal pages**

- The super admin chooses push, SMS and email for each event and edits the words. Cancellations and refunds keep at least one of them.
  The demo lists each message and sends nothing. Reminders that depend on the time need a server.
- A changed help answer starts again with no votes. Legal pages have a draft, a preview and their earlier versions. The texts are samples, not legal advice.

**Guest accounts**

- An account is deleted only when the guest asked and has no open booking, refund, case or support ticket. Amounts and reviews stay, without the name.
- Shared IDs are removed 90 days after a visit. This is a sample. Check the law on guest records before going live.

To try it, sign in as Anjali and open a confirmed booking of The Marina Hotel. **Demo: act as the guest** changes it or asks to stay longer.
Then sign in as the super admin and open **Payments**, **Support tickets** and **Account requests**.

## Listings and reach

**Listings**

- Stays have a star rating, and each room type has bedroom, bathroom and amenity details, a plan and its own photos.
  Restaurants have a style and dining spaces. Halls choose the events they accept, and guests can book a space only for those.
- Photos are sorted into groups that depend on the kind of property.
- A dish can be switched off, which hides it from guests. Halls can list catering menus. Catering is not part of the booking price.
- The pin on the map sets the position. The pictures come from OpenStreetMap, which gives commercial apps no guarantee,
  so set another provider in `core/data/map-tiles.ts` before release.

**Bookings**

- **Calendar sync** warns when two calendars have sold the same room for the same night. The partner moves or cancels one of the guests.
- A table, floor, space or the whole place can be closed for part of a day. Closing does not cancel bookings already made.
- The vendor chooses which filters guests see on the table plan. The preview can book a table as a guest.
- **Performance** is counted from the demo's bookings by the day of the visit. The six-month view, listing visits and saves start from samples.

**Super admin**

- **Homepage and coupons** also has category tiles, search tags and popular areas. Each finds listings by a rule in `core/data/search-rules.ts`.
- **App settings** adds, renames and deletes cities and property categories. One that a listing uses cannot be deleted, only switched off.
  A category cannot change its kind, such as from stay to restaurant.
- **Translations** holds the Hindi and Malayalam texts. Guests see one only after approval, and it needs a new check when the English changes.
  The sample texts have not been checked by a native reader.
- **Reports** shows how many searches end in a booking. The steps before the booking are samples.

To try it, sign in as Anjali, open Kowdiar Courtyard and see **Calendar sync**. Then choose The Amber Table, open **Booking view** and press **Preview**.

## Structure

| Folder                  | What is in it                                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------------- |
| `src/app/core/models`   | Data types                                                                                                    |
| `src/app/core/data`     | Sample data, the browser store, and rules for availability, layouts, tickets and listings                     |
| `src/app/core/services` | What the screens call. Replace `MockStore` behind these with the real API                                     |
| `projects/byh/layout`   | `@byh/layout`, the library that draws table plans, space plans, seat maps and stadiums. It has its own README |
| `src/app/features`      | One folder for each screen area                                                                               |
| `src/styles`            | Colours, fonts and shared classes, taken from the guest app                                                   |

Sample dates move forward each day, so there are always arrivals today.

## Not in the demo

Real sign-in, AI, payments, file storage, signed QR codes, email, SMS and WhatsApp. AI drafts are sample text built from the listing's own details in `description-writer.ts`. iCal links are samples and do not sync.
The commission rate is not decided, so the demo uses sample rates. Role checks, staff permissions, the admin password, feature switches, blocked guests and the activity log run in the browser only and are not security. The real API must enforce them.
