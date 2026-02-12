•	# Inbox Notification System Documentation
•	## Table of Contents
1.	[Overview](#overview)
2.	[Notification Display Logic](#notification-display-logic)
3.	[Key Concepts](#key-concepts)
a.	[HandoverOn](#handoveron)
b.	[ChatHandler](#chathandler)
4.	[Complete Flow Diagram](#complete-flow-diagram)
5.	[Backend Dependencies](#backend-dependencies)
6.	[Filter System](#filter-system)
7.	[Minimal Requirements (No Filters)](#minimal-requirements-no-filters)
8.	[Testing Guide](#testing-guide)
## Overview
The inbox notification system alerts users when new conversations or mentions arrive via SignalR in real-time. The notification banner appears at the top of the inbox showing counts of incoming chats and/or mentions.
**Key Files:**
- Component: `inbox.component.ts` / `inbox.component.html`
- Service: `inbox.service.ts`
- SignalR: `signal-r.service.ts`
- Models: `InboxUserMessage.model.ts`
---
## Notification Display Logic
### Template Display
**Location:** `inbox.component.html:117-144`
```html
<div *ngIf="notificationMessage$ | async as notificationMessage"
     class="usersUpdated__alert">
  <span>
    {{ notificationMessage | translate : { users: usersCount, notes: notesCount } }}
  </span>
  <button (click)="loadNewUsers()">
    {{ "WEBCHAT.PREVIEW" | translate }}
  </button>
</div>
### Observable Source
**Location:** `inbox.component.ts:129-146`
```typescript
notificationMessage$: Observable<string> = combineLatest({
  usersCount: this.inboxService.newUsersCounter$,
  notesCount: this.inboxService.newMentionsCounter$,
}).pipe(
  map(({ usersCount, notesCount }) => {
    if (!usersCount && !notesCount) return "";

    this.usersCount = usersCount;
    this.notesCount = notesCount;

    if (usersCount > 0 && notesCount > 0) {
      return "INBOX.COUNTER.INCOMING_CHATS_NOTES";
    } else if (usersCount > 0) {
      return "INBOX.COUNTER.INCOMING_CHATS";
    } else if (notesCount > 0) {
      return "INBOX.COUNTER.INCOMING_NOTES";
    }
  })
);
**Translation Keys:**
- `INBOX.COUNTER.INCOMING_CHATS` - "{{users}} new incoming chats"
- `INBOX.COUNTER.INCOMING_NOTES` - "{{notes}} new mentions"
- `INBOX.COUNTER.INCOMING_CHATS_NOTES` - "{{users}} new chats and {{notes}} mentions"
---

## Key Concepts
### HandoverOn
**What It Is:**
A boolean property indicating whether a conversation is in "handover" mode (control handed from bot to human agent).

**Values:**
- `HandoverOn = true` → Conversation is **"Opened"** (active, being handled by agent)
- `HandoverOn = false` → Conversation is **"Closed"** (bot is handling, no active agent)
**Location in Data:**
- `BotUser.HandoverOn`
- `UserData.HandoverOn` (should match BotUser value)
- `ChatUser.HandoverOn`

**Relationship to Notifications:**
The notification only shows if the user's `HandoverOn` status matches the current filter:
```typescript
// inbox.service.ts:715-716
if (this.currentUsersState === USERS_STATES.Opened && !newUser?.HandoverOn) return false;
if (this.currentUsersState === USERS_STATES.Closed && newUser?.HandoverOn) return false;
```
**Filter States:**
- `USERS_STATES.All` (0) → Show all, regardless of HandoverOn
- `USERS_STATES.Opened` (1) → Only show if `HandoverOn = true`
- `USERS_STATES.Closed` (2) → Only show if `HandoverOn = false`

**Examples:**
| Filter State | User's HandoverOn | Notification? |
|-------------|------------------|---------------|
| All | true | ✅ Yes |
| All | false | ✅ Yes |
| Opened | true | ✅ Yes |
| Opened | false | ❌ No |
| Closed | true | ❌ No |
| Closed | false | ✅ Yes |
---
### ChatHandler

**What It Is:**
A number representing the **CustomerId** of the admin/agent assigned to handle a conversation.
**Values:**
- `ChatHandler = 0` or `null` → Conversation is **unassigned**
- `ChatHandler = <customerId>` → Conversation is **assigned** to that admin

**Location in Data:**
- `BotUser.ChatHandler`
- `UserData.ChatHandler` (should match BotUser value)
- `ChatUser.ChatHandler`

**Purpose:**
Tracks which admin is responsible for handling each user conversation.

**Relationship to Notifications:**

The notification only shows if the user's `ChatHandler` matches the admin filter:

```typescript
// inbox.service.ts:720
if (!!this.currentAdminFilter.id && this.currentAdminFilter.id !== newUser?.ChatHandler)
  return false;

// inbox.service.ts:722 - Unassigned filter
if (this.includeUnassinged && newUser?.ChatHandler)
  return false;
```

**Assignment System:**

**UI Function:** `inbox.component.ts:338-353`
```typescript
setUserAdmin(currentUser) {
  // Find admin whose CustomerId matches ChatHandler
  const chatHandler = this.botAdmins.find(admin =>
    admin.CustomerId === currentUser.ChatHandler
  );

  if (chatHandler) {
    this.assignedAdmin = { ...chatHandler };  // Show this admin
  } else {
    this.assignedAdmin = { CustomerId: 0, TagId: 0 };  // Unassigned
  }
}
```

**Backend API:** `inbox-backend.service.ts:133-137`
```typescript
assignAdmin(psid, adminId, tagId, currAminId) {
  // POST /AssignChatAdmin
  // adminId becomes the ChatHandler
}
```

**Examples:**

| Admin Filter | User's ChatHandler | Notification? |
|-------------|-------------------|---------------|
| All (id=0) | Any value | ✅ Yes |
| Admin 5 | 5 | ✅ Yes (assigned to this admin) |
| Admin 5 | 10 | ❌ No (assigned to different admin) |
| Admin 5 | 0 | ❌ No (unassigned) |
| Unassigned only | 0 | ✅ Yes |
| Unassigned only | 5 | ❌ No (has admin assigned) |

**Relationship with HandoverOn:**

| HandoverOn | ChatHandler | Meaning |
|-----------|-------------|---------|
| true | 123 | Active conversation, assigned to admin 123 |
| true | 0 | Active conversation, waiting for assignment |
| false | 0 | Closed conversation, bot handling |
| false | 123 | Closed conversation (previously handled by admin 123) |

**Relationship with HandlerTeam:**

Conversations can be assigned in three ways:

```typescript
// Option 1: Assigned to specific admin
ChatHandler = 123
HandlerTeam = 0

// Option 2: Assigned to team (no specific admin)
ChatHandler = 0
HandlerTeam = 456

// Option 3: Assigned to admin from specific team
ChatHandler = 123
HandlerTeam = 456
```

---

## Complete Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│ 1. Backend sends SignalR message                                    │
│    Hub Method: "RecieveChannelMessageAsync"                         │
│    Data: JSON string of ConversationPayload[]                       │
└───────────────────────┬─────────────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────────────┐
│ 2. SignalR Service receives and parses                              │
│    signal-r.service.ts:49-52                                        │
│    Calls receiveMessage callback for each message                   │
└───────────────────────┬─────────────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────────────┐
│ 3. receiveMessage callback (inbox.service.ts:1028-1037)            │
│    - Adds message to current user's history if viewing that user    │
│    - Calls handleNewUserMessage()                                   │
└───────────────────────┬─────────────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────────────┐
│ 4. handleNewUserMessage (inbox.service.ts:635-663)                 │
│    - Skip if Type = Event                                           │
│    - Check if UserId exists in current users list                   │
│    - If exists → update user in list                                │
│    - If NEW → call notifyUsersUpdate()                              │
└───────────────────────┬─────────────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────────────┐
│ 5. notifyUsersUpdate (inbox.service.ts:682-710)                    │
│    - Reset counters if at 0                                         │
│    - Call passedFilter(userData, newUser)                           │
│    - If fails filter → EXIT (no notification)                       │
│    - If passes → categorize as chat or mention                      │
└───────────────────────┬─────────────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────────────┐
│ 6. passedFilter (inbox.service.ts:712-728)                         │
│    Check ALL active filters:                                        │
│    ✓ Channel filter                                                 │
│    ✓ Opened/Closed state (HandoverOn)                              │
│    ✓ Sentiment filter                                               │
│    ✓ Priority filter                                                │
│    ✓ Tags filter                                                    │
│    ✓ Admin assignment (ChatHandler)                                │
│    ✓ Agent notes filter                                             │
│    ✓ Unassigned filter                                              │
│    ✓ Team filter                                                    │
│    ✓ Date range filter                                              │
│    ✓ Search text (blocks if active)                                │
│    Return false if ANY filter fails                                 │
└───────────────────────┬─────────────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────────────┐
│ 7. Categorize notification (inbox.service.ts:694-698)              │
│    if (Object.keys(userData?.UnreadMentions).length > 0) {         │
│      newMentionsList[userId] = true;  // Mention notification      │
│    } else {                                                         │
│      newUsersList[userId] = true;      // Chat notification        │
│    }                                                                │
└───────────────────────┬─────────────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────────────┐
│ 8. Update counters (inbox.service.ts:702-703)                      │
│    newUsersCounterSub.next(Object.keys(newUsersList).length)       │
│    newMentionsCounterSub.next(Object.keys(newMentionsList).length) │
└───────────────────────┬─────────────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────────────┐
│ 9. Observable emits (inbox.component.ts:129-146)                   │
│    notificationMessage$ combines both counters                      │
│    Returns appropriate translation key                              │
└───────────────────────┬─────────────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────────────┐
│ 10. Template displays notification banner                           │
│     inbox.component.html:117-144                                    │
│     Shows translated message with counts                            │
│     "Preview" button → loadNewUsers() → resets counters             │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Backend Dependencies

### 1. SignalR Connection

**Setup:** `signal-r.service.ts:20-30`

```typescript
URL: AppConfig.signalrURL + `?botId=${botId}`
Transport: WebSockets
Authentication: Bearer token
Hub Method: "RecieveChannelMessageAsync"
```

**Requirements:**
- WebSocket connection must be available
- Hub must emit messages via `RecieveChannelMessageAsync` method
- Messages must be JSON-formatted array of `ConversationPayload[]`

---

### 2. Message Structure

**Top-level:** `ConversationPayload`

```typescript
{
  Type: UserConversationType,  // 0=Message, 1=Event, 2=Assign
  Payload: ChatMessage | ConversationEvent | AssignConversation
}
```

**For notifications, Type must be 0 (Message)**

---

### 3. ChatMessage Structure

**Location:** `InboxUserMessage.model.ts:23-43`

```typescript
{
  // CRITICAL - Identifies user
  UserId: string | number,

  // Required structure fields
  BotId: number,
  Channel: ChannelType,
  Sender: MessageSender,
  SentDate: Date,
  Message: InboxMessage[],

  // CRITICAL - User data from bot system
  BotUser: {
    // For HandoverOn filter (Opened/Closed)
    HandoverOn: boolean,

    // For admin assignment filter
    ChatHandler: number,

    // For team filter
    HandlerTeam: number,

    // For channel filter
    ChannelId: number,

    // For priority filter
    HandoverPriorty: number,

    // For tags filter
    tags: Array<{TagId: number}>,

    // For date range filter
    last_interaction: string,

    // Other fields...
    UserId: string,
    first_name: string,
    last_name: string,
    profile_pic: string,
    // ...etc
  },

  // CRITICAL - User display/filter data
  UserData: {
    // CRITICAL - Determines notification category
    UnreadMentions: Record<number, number>,  // Empty {} = chat, has keys = mention

    // For sentiment filter
    Sentiment: number,

    // Should match BotUser values
    HandoverOn: boolean,
    ChatHandler: number,

    // Display fields
    FirstName: string,
    LastName: string,
    ProfilePic: string,
    UnreadedMessages: number
  }
}
```

---

### 4. Field Requirements by Filter

#### Default Filter State (No Filters)
**Location:** `inbox.service.ts:469-484`

```typescript
{
  currentChannel: ChannelType.All (6),
  currentUsersState: USERS_STATES.All (0),
  currentSentiment: UserSatisfaction.Non (2),
  currentPriority: PriorityList.All (5),
  currentAdminFilter: { id: 0 },
  currentTeamFilter: 0,
  agentNoteFilter: 0,
  tagIds: [],
  includeUnassinged: false,
  searchValue: "",
  dateRange: [null, null]
}
```

#### Required Fields Per Filter

| Filter Active | Backend Field | Required Value |
|--------------|---------------|----------------|
| **Channel** | `BotUser.ChannelId` | Must match filter (or filter = All) |
| **Opened/Closed** | `BotUser.HandoverOn` | Must match state (or state = All) |
| **Sentiment** | `UserData.Sentiment` | Must match filter (or filter = Non) |
| **Priority** | `BotUser.HandoverPriorty` | Must match filter (or filter = All) |
| **Tags** | `BotUser.tags[]` | At least one tag in filter list (or list empty) |
| **Admin Assignment** | `BotUser.ChatHandler` | Must match admin ID (or filter id = 0) |
| **Agent Notes** | `UserData.UnreadMentions` | Must include agent ID as key (or filter = 0) |
| **Unassigned Only** | `BotUser.ChatHandler` | Must be 0/null (or filter = false) |
| **Team** | `BotUser.HandlerTeam` | Must match team ID (or filter = 0) |
| **Date Range** | `BotUser.last_interaction` | Must be within range (or no range set) |
| **Search** | N/A | Search must be empty (blocks all notifications) |

---

## Filter System

### Filter Check Logic
**Location:** `inbox.service.ts:712-728`

```typescript
passedFilter(userData: UserData, newUser: BotUser): boolean {
  const userTags: number[] = newUser?.tags ? newUser.tags.map((t) => t.TagId) : [];

  // All checks - if ANY fails, notification blocked
  if (this.currentChannel !== ChannelType.All && this.currentChannel !== newUser?.ChannelId)
    return false;

  if (this.currentUsersState === USERS_STATES.Opened && !newUser?.HandoverOn)
    return false;

  if (this.currentUsersState === USERS_STATES.Closed && newUser?.HandoverOn)
    return false;

  if (userData && this.currentSentiment !== UserSatisfaction.Non && this.currentSentiment !== userData.Sentiment)
    return false;

  if (this.currentPriority !== PriorityList.All && this.currentPriority !== newUser?.HandoverPriorty)
    return false;

  if (this.tagIds.length && !this.checkCommon(this.tagIds, userTags))
    return false;

  if (!!this.currentAdminFilter.id && this.currentAdminFilter.id !== newUser?.ChatHandler)
    return false;

  if (this.agentNoteFilter !== 0 && !Object.keys(userData.UnreadMentions).includes(this.agentNoteFilter + ""))
    return false;

  if (this.includeUnassinged && newUser?.ChatHandler)
    return false;

  if (this.currentTeamFilter !== 0 && this.currentTeamFilter !== newUser?.HandlerTeam)
    return false;

  if (this.dateRange[0] && this.dateRange[1] &&
      (newUser?.last_interaction < this.dateRange[0] || newUser?.last_interaction > this.dateRange[1]))
    return false;

  if (!!this.searchValue.trim())
    return false;

  return true;
}
```

### Enum Values

```typescript
// ChannelType (InboxUserMessage.model.ts:262-270)
enum ChannelType {
  Facebook = 0,
  WebChat = 1,
  WhatsApp = 2,
  All = 6,
  Instagram = 8,
  Twitter = 9,
  Sms = 10
}

// USERS_STATES (InboxUserMessage.model.ts:283-289)
enum USERS_STATES {
  All = 0,
  Opened = 1,
  Closed = 2,
  Banned = 3,
  Unread = 4
}

// UserSatisfaction (InboxUserMessage.model.ts:291-296)
enum UserSatisfaction {
  Negative = -1,
  Neutral = 0,
  Positive = 1,
  Non = 2
}

// PriorityList (HandOverResponseType.enum.ts:8-15)
enum PriorityList {
  NotSet = 0,
  Low = 1,
  Normal = 2,
  High = 3,
  Urgent = 4,
  All = 5
}
```

---

## Minimal Requirements (No Filters)

### When No Filters Are Applied

With default filter values, **ALL filter checks are skipped**. The notification shows for **any new user** regardless of their data.

### Absolute Minimum Payload

```json
{
  "Type": 0,
  "Payload": {
    "UserId": "user_12345",
    "BotUser": {},
    "UserData": {
      "UnreadMentions": {}
    }
  }
}
```

### Field Requirements

| Field | Required? | Can Be | Notes |
|-------|-----------|--------|-------|
| `Type` | ✅ YES | `0` only | Must be Message type |
| `Payload.UserId` | ✅ YES | Any string/number | Must be NEW (not in current list) |
| `Payload.BotUser` | ✅ YES | `{}`, `null`, or any object | Can be empty, uses optional chaining |
| `Payload.UserData` | ✅ YES | Object with UnreadMentions | Must exist to avoid crash |
| `Payload.UserData.UnreadMentions` | ✅ YES | `{}` or `{key: value}` | Determines chat vs mention |

### Why These Checks Pass

With default filters, all checks are skipped:

```typescript
// Line 714: currentChannel = All (6)
if (6 !== ChannelType.All && ...) // → false, check skipped

// Line 715: currentUsersState = All (0)
if (0 === USERS_STATES.Opened && ...) // → false, check skipped

// Line 717: currentSentiment = Non (2)
if (2 !== UserSatisfaction.Non && ...) // → false, check skipped

// Line 718: currentPriority = All (5)
if (5 !== PriorityList.All && ...) // → false, check skipped

// Line 719: tagIds = []
if ([].length && ...) // → false (0 is falsy), check skipped

// Line 720: currentAdminFilter.id = 0
if (!!0 && ...) // → false, check skipped

// Line 721: agentNoteFilter = 0
if (0 !== 0 && ...) // → false, check skipped

// Line 722: includeUnassinged = false
if (false && ...) // → false, check skipped

// Line 723: currentTeamFilter = 0
if (0 !== 0 && ...) // → false, check skipped

// Line 724: dateRange = [null, null]
if (null && null && ...) // → false, check skipped

// Line 726: searchValue = ""
if (!!"" && ...) // → false, check skipped
```

**Result:** All checks pass, notification shows for any new user!

---

## Testing Guide

### Test Case 1: Minimal New Chat Notification

**Scenario:** No filters applied, new user sends message

**SignalR Payload:**
```json
[
  {
    "Type": 0,
    "Payload": {
      "UserId": "test_user_001",
      "BotUser": {},
      "UserData": {
        "UnreadMentions": {}
      }
    }
  }
]
```

**Expected Result:**
- ✅ Notification banner appears
- ✅ Shows: "1 new incoming chat" (or translated equivalent)
- ✅ Counter: `usersCount = 1`, `notesCount = 0`

---

### Test Case 2: Minimal New Mention Notification

**Scenario:** No filters applied, new user with mention

**SignalR Payload:**
```json
[
  {
    "Type": 0,
    "Payload": {
      "UserId": "test_user_002",
      "BotUser": {},
      "UserData": {
        "UnreadMentions": {
          "123": 1
        }
      }
    }
  }
]
```

**Expected Result:**
- ✅ Notification banner appears
- ✅ Shows: "1 new mention" (or translated equivalent)
- ✅ Counter: `usersCount = 0`, `notesCount = 1`

---

### Test Case 3: Combined Chat and Mention

**Scenario:** One new chat, one new mention

**SignalR Payload:**
```json
[
  {
    "Type": 0,
    "Payload": {
      "UserId": "test_user_003",
      "BotUser": {},
      "UserData": {"UnreadMentions": {}}
    }
  },
  {
    "Type": 0,
    "Payload": {
      "UserId": "test_user_004",
      "BotUser": {},
      "UserData": {"UnreadMentions": {"456": 2}}
    }
  }
]
```

**Expected Result:**
- ✅ Notification banner appears
- ✅ Shows: "1 new chat and 1 new mention" (or translated equivalent)
- ✅ Counter: `usersCount = 1`, `notesCount = 1`

---

### Test Case 4: Filter by Opened Conversations

**Scenario:** Filter = Opened, user with HandoverOn = true

**Setup:**
```typescript
currentUsersState = USERS_STATES.Opened (1)
```

**SignalR Payload:**
```json
[
  {
    "Type": 0,
    "Payload": {
      "UserId": "test_user_005",
      "BotUser": {
        "HandoverOn": true
      },
      "UserData": {"UnreadMentions": {}}
    }
  }
]
```

**Expected Result:**
- ✅ Notification banner appears (HandoverOn matches filter)

**SignalR Payload (should fail):**
```json
[
  {
    "Type": 0,
    "Payload": {
      "UserId": "test_user_006",
      "BotUser": {
        "HandoverOn": false
      },
      "UserData": {"UnreadMentions": {}}
    }
  }
]
```

**Expected Result:**
- ❌ No notification (HandoverOn doesn't match filter)

---

### Test Case 5: Filter by Admin Assignment

**Scenario:** Filter = Admin ID 123

**Setup:**
```typescript
currentAdminFilter.id = 123
```

**SignalR Payload:**
```json
[
  {
    "Type": 0,
    "Payload": {
      "UserId": "test_user_007",
      "BotUser": {
        "ChatHandler": 123
      },
      "UserData": {"UnreadMentions": {}}
    }
  }
]
```

**Expected Result:**
- ✅ Notification banner appears (ChatHandler matches filter)

**SignalR Payload (should fail):**
```json
[
  {
    "Type": 0,
    "Payload": {
      "UserId": "test_user_008",
      "BotUser": {
        "ChatHandler": 456
      },
      "UserData": {"UnreadMentions": {}}
    }
  }
]
```

**Expected Result:**
- ❌ No notification (ChatHandler doesn't match filter)

---

### Test Case 6: Filter by Unassigned

**Scenario:** Filter = Unassigned only

**Setup:**
```typescript
includeUnassinged = true
```

**SignalR Payload:**
```json
[
  {
    "Type": 0,
    "Payload": {
      "UserId": "test_user_009",
      "BotUser": {
        "ChatHandler": 0
      },
      "UserData": {"UnreadMentions": {}}
    }
  }
]
```

**Expected Result:**
- ✅ Notification banner appears (unassigned)

**SignalR Payload (should fail):**
```json
[
  {
    "Type": 0,
    "Payload": {
      "UserId": "test_user_010",
      "BotUser": {
        "ChatHandler": 123
      },
      "UserData": {"UnreadMentions": {}}
    }
  }
]
```

**Expected Result:**
- ❌ No notification (has ChatHandler, not unassigned)

---

### Test Case 7: Click Preview Button

**Scenario:** Notification showing, user clicks "Preview"

**Action:**
```typescript
// User clicks button
loadNewUsers() // inbox.component.ts:292-296
```

**Expected Result:**
- ✅ Calls `inboxService.loadAllUsers()`
- ✅ Shows fullscreen loader
- ✅ Fetches fresh user list from server
- ✅ Resets counters: `newUsersCounterSub.next(0)` and `newMentionsCounterSub.next(0)`
- ✅ Notification banner disappears
- ✅ New users appear in user list

---

### Test Case 8: Existing User (No Notification)

**Scenario:** User already in list sends new message

**SignalR Payload:**
```json
[
  {
    "Type": 0,
    "Payload": {
      "UserId": "existing_user_in_list",
      "BotUser": {},
      "UserData": {"UnreadMentions": {}}
    }
  }
]
```

**Expected Result:**
- ❌ No notification (user already in list)
- ✅ User's message updated in list
- ✅ User moved to top of list (if sorted by recent)

---

### Test Case 9: Event Type (No Notification)

**Scenario:** Event message received

**SignalR Payload:**
```json
[
  {
    "Type": 1,
    "Payload": {
      "UserId": "test_user_011",
      "Type": "some_event"
    }
  }
]
```

**Expected Result:**
- ❌ No notification (Type = Event, not Message)
- ✅ Event processed internally (state updates, etc.)

---

### Test Case 10: Active Search (Blocks Notification)

**Scenario:** Search is active with text

**Setup:**
```typescript
searchValue = "john"
```

**SignalR Payload:**
```json
[
  {
    "Type": 0,
    "Payload": {
      "UserId": "test_user_012",
      "BotUser": {},
      "UserData": {"UnreadMentions": {}}
    }
  }
]
```

**Expected Result:**
- ❌ No notification (search blocks all notifications)
- ✅ User not added to list (doesn't match search filter)

---

## Quick Reference Card

### Notification Shows When:
✅ Type = 0 (Message)
✅ UserId is NEW (not in current list)
✅ Passes ALL active filters
✅ Search is empty

### Notification Does NOT Show When:
❌ Type = 1 (Event) or 2 (Assign)
❌ UserId already exists in list
❌ Fails ANY active filter
❌ Search has text

### To Clear Notification:
- Click "Preview" button → Loads new users, resets counters
- Or refresh users manually

### Critical Backend Fields:
1. `Type` = 0
2. `Payload.UserId` = unique ID
3. `Payload.UserData.UnreadMentions` = object (empty or with keys)
4. `Payload.BotUser.HandoverOn` = boolean (if Opened/Closed filter active)
5. `Payload.BotUser.ChatHandler` = number (if admin filter active)

---

## Troubleshooting

### Notification Not Showing?

Check these in order:

1. **Is SignalR connected?**
   - Check browser console for connection errors
   - Verify WebSocket connection in Network tab

2. **Is the message Type correct?**
   - Must be `Type = 0` (Message)
   - Events (Type = 1) don't trigger notifications

3. **Is the user already in the list?**
   - Notifications only for NEW users
   - Check if UserId exists in current users

4. **Are filters applied?**
   - Check filter values in inbox service
   - User must pass ALL active filters

5. **Is search active?**
   - Active search blocks ALL notifications
   - Clear search to enable notifications

6. **Is UnreadMentions present?**
   - Must be an object (not null/undefined)
   - `{}` = chat notification
   - `{"123": 1}` = mention notification

7. **Check browser console**
   - Look for JavaScript errors
   - Check SignalR message parsing

### Notification Shows But Count is Wrong?

1. **Multiple messages received**
   - Each unique UserId increments counter
   - Same UserId won't increment again

2. **UnreadMentions format**
   - Empty object `{}` → adds to usersCount
   - Object with keys `{"123": 1}` → adds to notesCount
   - Check which counter is incrementing

3. **Previous notifications not cleared**
   - Counters persist until "Preview" clicked
   - Check if previous users still in counter lists

---

## Additional Notes

### Performance Considerations

- Counters update in real-time via BehaviorSubjects
- Filter checks use optional chaining (`?.`) to avoid crashes
- No API calls during filter checks (all data from SignalR message)

### Security Considerations

- SignalR requires authentication token
- Backend validates user permissions
- Frontend only shows conversations user has access to

### Internationalization

All notification messages use translation keys:
- `INBOX.COUNTER.INCOMING_CHATS`
- `INBOX.COUNTER.INCOMING_NOTES`
- `INBOX.COUNTER.INCOMING_CHATS_NOTES`

Ensure these keys exist in translation files.

---

**Document Version:** 1.0
**Last Updated:** 2024
**Related Components:** inbox, signal-r, analytics

