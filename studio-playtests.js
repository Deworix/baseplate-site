// Local to both the public decoder and the desktop Studio view. Match data never leaves the caller.
export const studioPlaytests = [
  {
    id: 'index-nil',
    check: 'Can a fresh player use the feature?',
    steps: ['Start a fresh Studio playtest. In Output, select the side that logged the error.', 'Try the affected action as soon as you spawn, then try it again after the game has loaded.', 'Compare what the player saw on each attempt and whether the same nil error appeared.'],
    re: /attempt to index (?:nil|a nil value)(?: with(?: key)? ['"]?([\w.]+)['"]?)?/i,
    title: 'Something before the dot does not exist',
    why: function (m) {
      var member = m[1];
      return member
        ? 'The error names “' + member + '” because that is what you asked for. The thing that is nil is whatever stood immediately to the left of it.'
        : 'A value you indexed with a dot or bracket was nil. Read the line backwards: the nil is whatever came before the member you asked for.';
    },
    causes: [
      'The instance has not replicated to the client yet — use WaitForChild with a timeout.',
      'player.Character does not exist yet; use player.Character or player.CharacterAdded:Wait().',
      'The name or path is wrong — lookups are exact and case-sensitive.',
      'A function legitimately returned nil (FindFirstChild does this by design).',
      'The instance was destroyed and something still holds a reference.',
      'It only exists on the server (ServerStorage / ServerScriptService never replicates).'
    ],
    link: { href: 'roblox-attempt-to-index-nil.html', text: 'Full breakdown of all six causes' }
  },
  {
    id: 'infinite-yield',
    check: 'Does the missing object ever arrive?',
    steps: ['Start a fresh playtest and repeat the action that produced the warning.', 'On the side that logged the warning, look under the named parent in Explorer. Watch for the child to appear.', 'Try the feature again. Report whether it worked, arrived late or stayed stuck.'],
    re: /infinite yield possible on ['"]?(.+?)['"]?\s*$/im,
    title: 'WaitForChild is still waiting',
    why: function (m) {
      return 'This thread paused until the requested child appears. It can still resume after the warning.' +
        (m[1] ? ' It is waiting on ' + m[1].trim() + '.' : '');
    },
    causes: [
      'Name or case is wrong — WaitForChild("mainGui") never finds "MainGui".',
      'Wrong parent: the object was moved into a folder the script does not know about.',
      'It only exists on the server, so a LocalScript waits forever.',
      'The script that was supposed to create it errored first — read the FIRST error in Output.',
      'StreamingEnabled has not loaded that part of the world.',
      'You are waiting too deep: the parent has not arrived yet either.'
    ],
    fix: 'Pass a timeout and handle nil: local gui = playerGui:WaitForChild("MainGui", 10)',
    link: { href: 'roblox-infinite-yield-possible.html', text: 'A wait pattern that cannot hang' }
  },
  {
    id: 'not-valid-member',
    check: 'Is the child there when the action runs?',
    steps: ['Play on the client or server that reported the error.', 'Repeat the action and inspect the parent in Explorer. Check the exact child name and when it appears.', 'Repeat after the child appears, if it does. Compare the visible result and Output.'],
    re: /(\S+) is not a valid member of (\S+)/i,
    title: 'That child is not there right now',
    why: function (m) {
      return '“' + m[1] + '” does not exist under ' + m[2] + ' at the moment the line ran. Unlike WaitForChild, a plain dot access does not wait.';
    },
    causes: [
      'Timing: the object exists eventually, but not yet — use WaitForChild with a timeout.',
      'A typo or wrong capitalisation in the name.',
      'The object lives somewhere else in the hierarchy than the script assumes.',
      'It is server-only and this is a LocalScript.'
    ],
    link: { href: 'roblox-attempt-to-index-nil.html', text: 'Same family of causes, explained' }
  },
  {
    id: 'call-nil',
    check: 'Does the first call work after joining?',
    steps: ['Start a new playtest and use the affected control once.', 'At the reported line, inspect the value being called and check its type.', 'Use the control again after setup finishes. Record which attempt failed and what happened on screen.'],
    re: /attempt to call a (?:nil|table|string|number) value(?: \(([\w.]+) ['"]?([\w.]+)['"]?\))?/i,
    title: 'You called something that is not a function',
    why: function (m) {
      return m[2]
        ? '“' + m[2] + '” is not a function at that point — it is nil or a value of the wrong type.'
        : 'The thing being called is not a function. Usually it is nil, or a table you meant to index rather than call.';
    },
    causes: [
      'A method called with a dot instead of a colon, or the reverse: obj.Method() vs obj:Method().',
      'A misspelled function name — the lookup returns nil, then you call the nil.',
      'A module that returned nothing, so requiring it gives nil.',
      'The function is defined below the line that calls it, in a script that runs top to bottom.'
    ]
  },
  {
    id: 'arith-nil',
    check: 'Does the first change to a number work?',
    steps: ['Use a fresh test profile in an isolated test experience.', 'Trigger the first action that changes the affected number. Note its value before and after.', 'Repeat once on the same profile. Compare the visible values and the arithmetic error in Output.'],
    re: /attempt to perform arithmetic \(([^)]+)\) on (?:a )?(nil|string|boolean|table)(?: value)?(?: \(([\w.]+) ['"]?([\w.]+)['"]?\))?/i,
    title: 'Doing maths on something that is not a number',
    why: function (m) {
      return 'The ' + m[1] + ' operation received a ' + m[2] + '.' + (m[4] ? ' The value involved is “' + m[4] + '”.' : '');
    },
    causes: [
      'A value read before it was initialised — a leaderstat or profile field that is still nil.',
      'A DataStore load that failed or returned nil for a new player, with no default applied.',
      'A number that arrived from a remote as a string, or as nothing at all.',
      'An attribute or config key that does not exist, silently returning nil.'
    ],
    fix: 'Default it at the point of use: local coins = profile.Coins or 0'
  },
  {
    id: 'compare-nil',
    check: 'Does the condition work before the value is set?',
    steps: ['Start the affected feature in a fresh playtest.', 'At the comparison, inspect both operands and their types on the first attempt.', 'Repeat when the expected value is available. Report whether the player got the intended result each time.'],
    re: /attempt to compare (?:(\w+) with (\w+)|(?:a )?nil)/i,
    title: 'Comparing a value that is not there',
    why: function (m) {
      return m[1] ? 'You compared a ' + m[1] + ' with a ' + m[2] + '. One side is not the type you expected.' : 'One side of the comparison is nil.';
    },
    causes: [
      'The same root cause as arithmetic on nil: uninitialised state, a failed load, or a missing default.',
      'A remote handler trusting that the client sent a number when it may send anything.'
    ],
    fix: 'Guard before comparing, and validate anything that came from a client.'
  },
  {
    id: 'module-error',
    check: 'Which error appears first on a fresh run?',
    steps: ['Stop Play, clear Output and start a new session.', 'Trigger the feature that loads the module. Read the earliest error on the same side of the session.', 'After a change, restart Play and repeat the same action so the module loads afresh.'],
    re: /requested module experienced an error while loading/i,
    title: 'A ModuleScript failed while loading',
    why: function () {
      return 'The real problem is inside the module, not at your require() line. Every script requiring it will report this same unhelpful message.';
    },
    causes: [
      'An error at the top level of the module — look for the FIRST error in Output, above this one.',
      'The module depends on something that is not loaded yet at require time.',
      'A cyclic require: two modules requiring each other.'
    ],
    fix: 'Scroll up. The first error in Output is the cause; this line is the consequence.'
  },
  {
    id: 'timeout',
    check: 'Can the action finish before the script times out?',
    steps: ['Use a local test copy with the same starting state.', 'Trigger the slow action once. Note what stopped responding and the script named in Output.', 'Restart the copy and repeat with the same input after the change. Check that the action actually finishes.'],
    re: /(?:script timeout|exhausted allowed execution time)/i,
    title: 'A script ran too long without yielding',
    why: function () {
      return 'A loop or long computation blocked the thread past the allowed budget without a yield.';
    },
    causes: [
      'A while loop with no task.wait() in it.',
      'A repeat ... until on a condition that never becomes true.',
      'Heavy work over a large table done in one frame instead of being chunked.'
    ],
    fix: 'Yield inside long loops with task.wait(), and split heavy passes across frames.'
  },
  {
    id: 'cast',
    check: 'Which input reaches the Roblox API?',
    steps: ['In a local playtest, repeat the action that produces the cast error.', 'Inspect the argument at the reported call and compare its type with the API parameter.', 'Repeat with the same player input after the change. Check both Output and the visible result.'],
    re: /unable to cast (?:value to |)(.+)/i,
    title: 'Wrong type passed to a Roblox API',
    why: function (m) {
      return 'A Roblox property or function received a type it cannot convert' + (m[1] ? ' (' + m[1].trim() + ')' : '') + '.';
    },
    causes: [
      'Passing a number where a Vector3, UDim2 or Color3 is expected — or the reverse.',
      'Passing an Instance where a value type is expected.',
      'A value from a remote or DataStore that lost its type in the round trip (DataStores cannot store Vector3, CFrame or Color3).'
    ]
  },
  {
    id: 'http-disabled',
    check: 'Can the feature complete its HTTP request?',
    steps: ['Open a separate test experience and use a test endpoint you control.', 'Repeat the feature that makes the request. Inspect the HTTP setting for this test experience and the server Output.', 'After correcting the test setup, repeat the same action and check the response and the feature that uses it.'],
    re: /http requests are not enabled|http is not enabled/i,
    title: 'HttpService is off for this place',
    why: function () {
      return 'HTTP requests are disabled by default and must be enabled per place.';
    },
    causes: ['Game Settings → Security → Allow HTTP Requests is off.', 'Testing in an unpublished place.']
  },
  {
    id: 'datastore-queue',
    check: 'Did the queued save survive a rejoin?',
    steps: ['Use a separate published test experience and a disposable test profile. Note the starting value.', 'Repeat the action that originally queued a save. Record the expected value and watch server Output.', 'Leave and rejoin after the save should have finished. Compare the loaded value with the one you recorded.'],
    re: /request was added to (?:the )?queue|datastore request.{0,80}(?:throttl|queued)/i,
    title: 'DataStore throttling',
    why: function () {
      return 'You are over the request budget, so calls are being queued instead of executed. A queued save may not complete before a server shuts down.';
    },
    causes: [
      'Saving on every change instead of on a timer plus on leave.',
      'A burst of writes with no budget check.'
    ],
    fix: 'Coalesce changes in memory, save periodically, and check GetRequestBudgetForRequestType before bursts.',
    link: { href: 'roblox-datastore-not-saving.html', text: 'The seven causes of data not saving' }
  },
  {
    id: 'datastore-api',
    check: 'Can Studio read a known test value?',
    steps: ['Use a separate published test experience with a disposable key whose value you know.', 'Check Studio API access in the test experience and read the key from a server script.', 'Compare the returned value with the known one. Report the access error if the read still fails.'],
    re: /datastore.*(?:not available|api services|studio access|StudioAccessToApisNotAllowed)|403.*datastore|StudioAccessToApisNotAllowed/i,
    title: 'DataStores are not available here',
    why: function () {
      return 'The place cannot reach DataStore services at all.';
    },
    causes: [
      'Studio access to API services is off: Game Settings → Security → Enable Studio Access to API Services.',
      'The place is unpublished, so there is no universe to store against.'
    ],
    link: { href: 'roblox-datastore-not-saving.html', text: 'DataStore troubleshooting' }
  },
  {
    id: 'remote-args',
    check: 'Does a normal player action send every argument?',
    steps: ['Start a local playtest and use the affected control as a player.', 'Inspect the values received at the reported call, in order. Check which required value is missing.', 'Repeat the same input after the change. Confirm the expected game action happens once.'],
    re: /(?:argument \d+ missing or nil|missing argument)/i,
    title: 'A required argument was not passed',
    why: function () {
      return 'A function or remote was called with fewer arguments than it needs — and if this is a server handler, a client can do that deliberately.';
    },
    causes: [
      'A caller that forgot a parameter.',
      'A remote handler assuming the client always sends well-formed arguments.'
    ],
    fix: 'Validate every argument that crosses a remote before using it.',
    link: { href: 'roblox-remoteevent-security-checklist.html', text: 'What to validate on every remote' }
  }
];

export function matchStudioPlaytest(message) {
  for (const rule of studioPlaytests) {
    const match = rule.re.exec(message);
    if (match) return { rule, match };
  }
  return null;
}
