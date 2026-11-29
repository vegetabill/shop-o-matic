# Shop-o-matic

A shopping list app for households to keep track of items needed to buy.

## New Requirements

This is the original document for references purposes. New changes should use openspec. See README.md for instructions.

## Tech Stack

The API backend app is powered by Ruby on Rails and a front end of a React Native app.

## Home Assistant Integration

Link your HA instance to an MQTT broker. 


### HA Automation

Add an automation to republish any shopping_list events into a topic of your choice. 

Set `household_id` to the household's 6-character join code (the same code used to invite members), not its database ID.

```json
{
  "household_id": "ABC123",
  "action": "{{trigger.event.data.action}}",
  "item": "{{trigger.event.data.item.name}}"
}
```

### Rails Config

Configure the MQTT env vars. The listener is disabled unless `MQTT_HOST` is set.

```
MQTT_HOST: your-broker.local
MQTT_PORT: 1883                # optional, defaults to 1883
MQTT_TOPIC: shop-o-matic/#     # optional, defaults to shop-o-matic/#
MQTT_USERNAME: xxxx            # optional
MQTT_PASSWORD: xxxx            # optional
```

The incoming MQTT payload you send will look like this:

```json
{ 
  "action": "add", 
  "item": "impossible burgers",
  "household_id": "ABC123"
}
```

The `item` will be added in the same way it would be if typed into the mobile app and added.

Currently, only `add` is supported so you'll have to clear the list periodically.


## General Features / Setup

- You log in through Auth0; the available login providers are configured in the Auth0 tenant
- You can create and share lists with other members of your household
- Households are shared with a 6-character join code, sent any way the user wants through the phone's native share sheet
- The share message also includes an invite URL; to join, enter the code or paste the URL into Join with Code
- You can create Stores and assign each a color
- You can create or edit Categories of where the item can be found, e.g. "Frozen" or "Produce"
- You can sign out from the household screen
- The household screen shows a connection error when the server is unreachable
- The privacy policy is available at `/privacy`

## Predefined Data
- Each new household should start with a single store called "Grocery Store"
- Each new household should also start with a set of typical grocery store categories, e.g. "Snacks", "Frozen", "Dairy Case", etc.
- Each new household should also start with a set of descriptor words, e.g. "frozen", "canned", "organic", "diced", etc. (see Item Names below)

## Admin Portal

- A web interface at `/admin` lets admins manage users and households
- Users have a role of `normal` or `admin`; only `admin` users can sign in to the portal
- Admins sign in through Auth0
- Admins can create, edit, and delete users and households, and add or remove household members

## Household Mode

- Normally when visiting the list you start in household mode
- An autocomplete add item field will search items you have added in the past to autofill the name and other info like Category
  - Search matches every word you type, in any order, ignoring case and extra spaces, and partial words count: "froz spin" finds "Spinach, frozen"
- Adding an item whose name matches an existing item never creates a duplicate; the existing item goes back on the list with its category, notes, priority, and stores unchanged (see Item Names below)
- In household mode you can add items to the list
- For each item you can tag them with the store(s) that carry the item or (if not it will be unknown)
- Items are grouped by Category, and within each Category sorted by priority: Need Now, then no priority, then On Sale
- Priority is shown as a colored bar on the item row, and On Sale items use a de-emphasized font
- Store tags are not shown on the list; they are visible when editing an item

### Item Names

- Two names are the same item if they have the same words, ignoring case, extra spaces, commas, and word order: "Frozen spinach", "frozen  SPINACH", and "Spinach, frozen" are one item
- New and renamed items are saved in a canonical form: the main words first (first letter capitalized), then a comma and any descriptor words in lowercase, alphabetically. "organic Frozen spinach" is saved as "Spinach, frozen, organic"
- If a name is all descriptors or has none, it keeps its word order: "frozen" is saved as "Frozen", "peanut butter" as "Peanut butter"
- Renaming an item to another item's name is not allowed
- Each household has its own descriptor list, managed on the Descriptors tab like categories. Descriptors are single words, stored in lowercase
- A household's descriptor list is never left empty: deleting the last descriptor is not allowed, and a household that somehow has none gets the defaults added back automatically. A list with at least one word is left as is
- Changing the descriptor list affects only names saved afterwards. Items that existed before this rule keep their names, and existing duplicates are not merged

### List Item

This describes the item data:

- Name, e.g. carrots
- Notes, a small text field where you can put quantity or weight or other info
- Category, e.g. "Produce"
- Priority: None, On Sale, or Need Now
- Store(s), e.g. "Whole Foods" and "Rainbow" where you can find it to buy
- Timestamps of when the item was last updated and by which user
- When and where it was last purchased, shown when editing the item
- When an item has been purchased it should not be deleted so the next time it is added it will have the same attributes


## Shopping Mode

- In shopping mode you pick what store you are shopping at
- You will see items tagged for the current store, plus items with no store tags
- Items are grouped by Category, and within each Category sorted by priority like household mode
- Each store can have its own category order, so the list follows the store's layout (e.g. "Cleaning Supplies" first at Costco, "Produce" first at the grocery store)
  - Set it from the Stores tab: edit the store and drag categories into order under Category Order, then Save Changes
  - A store you haven't ordered uses the same category order as household mode; "Reset to default" puts a store back on it
  - "Uncategorized" is always first
  - Categories added after a store was ordered appear after its ordered categories
  - The order is shared with everyone in the household
- For each item you can swipe right to say it can't be bought here, then pick one of:
  - Out of stock (this trip): hides the item for the rest of the trip and leaves it on the list with its store tags unchanged
  - No longer at this store: removes the current store from the item's store tags and hides it for the rest of the trip; the item stays on the list
- Items with no store tags only offer "Out of stock (this trip)", since there is no store to remove
- Hiding an item you had checked off unchecks it, so Done Shopping won't take it off the list
- For each item you can check it off as purchased which will show as crossed out
- The purchased items will stay as crossed out until you tap Done Shopping, which ends the trip and takes purchased items off the list

### Pausing and Resuming Shopping Mode

Your selections are saved automatically as you shop, so if you leave the shopping screen the trip stays paused. Saved selections are not finalized until you tap Done Shopping.

When you click Start Shopping it will show any in-progress shopping trips and let you resume them.