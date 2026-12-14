export const telescopePoseGestureGuide = {
  slug: 'puzzles/telescope-pose-gesture',
  kind: 'puzzle',
  title: 'Big Walk Telescope Pose & Gesture Puzzle Guide',
  h1: 'Big Walk 5-Telescope Mountain Pose & Gesture Puzzle Solution',
  description:
    'Solve the Big Walk 5-telescope pose and gesture puzzle: match each silhouette with v1.6.0 arm controls, claim the red gourd, and find the Gesture Peg.',
  verificationStatus: 'source_checked',
  verificationLabel: 'Official v1.6.0 patch notes and player guides linked',
  status: 'published',
  evidenceLevel: 'corroborated',
  indexable: true,
  category: 'observation & pose',
  tower: 'Green Tower highlands',
  area: 'Five-Telescope Mountain Overlook',
  aliases: [
    'big walk gesture puzzle',
    'big walk pose puzzle',
    'pose puzzle big walk',
    'big walk telescope puzzle',
    'telescope puzzle big walk',
    'five telescope puzzle',
    '5 telescope mountain puzzle',
    'big walk camera puzzle',
    'gesture peg location',
    'gesture insert location',
  ],
  visualCues: [
    'five mounted highland telescopes',
    'pose silhouette frames in viewfinders',
    'distant mountain posing pedestals',
    'portable gesture peg and red reward clamp',
  ],
  nearbyLandmarks: [
    'Green Tower chairlift route',
    'central mountain ridge',
    'fixed canyon megaphone stands',
    'GPS pickup sector',
  ],
  searchIntent: {
    heading: 'Are you solving the 5-Telescope Mountain puzzle or hunting a Gesture Peg?',
    answer:
      'Both paths lead to the same highland overlook: a row of five fixed telescopes aimed across a gap toward posing platforms. Clearing the sequence awards a standard red puzzle gourd, and this exact site also holds the portable Gesture / Pose clue piece requested by Forget-Me-Not and the Four-Piece blue platform.',
    columnHeadings: ['Your goal', 'What you see', 'How to use this page'],
    rows: [
      {
        label: '5-Telescope Pose / Camera Puzzle',
        cue: 'Five fixed scopes or viewfinders looking out at distant mountain markers where teammates must stand and strike body poses.',
        guidance: 'Follow the spotter + poser role split and v1.6.0 First Person Arm Movement steps below.',
      },
      {
        label: 'Forget-Me-Not Gesture Peg',
        cue: 'Your peninsula blue console shows a body-pose or raised-arm slot.',
        guidance: 'Match the pose requested by your host console here and carry the portable Gesture Peg back on a Backpack.',
      },
      {
        label: 'Four-Piece Blue Platform Gesture Insert',
        cue: 'The blue stairs under the weather balloon display a posed walker placard.',
        guidance: 'Retrieve the matching pose insert from this 5-telescope mountain station and return it to the Blue Tower stairs.',
      },
    ],
  },
  goal: 'Station one spotter at the five highland telescopes while teammates travel to the target mountain markers, mirror each viewfinder silhouette using arm, crouch, and facing controls, and collect the red gourd plus any required Gesture Peg.',
  quickAnswerHeading: 'How to solve the 5-Telescope Pose & Gesture puzzle',
  navigationHeading: 'Coordinate long-range pose callouts cleanly',
  directAnswer:
    'Leave one observer at the five mounted telescopes and send at least one poser across to the distant platforms visible through the lenses. Enable First Person Arm Movement (added in Big Walk v1.6.0) so posers can see their own arm angles, use a Belt-clipped Walkie-Talkie or nearby fixed Megaphone (extended range in v1.5.1) to call out left/right arm height, crouch state, and body facing from the spotter’s lens perspective, hold each pose until the stage registers, then collect the red reward.',
  datePublished: '2026-12-12',
  progressiveHints: [
    {
      title: 'Hint 1 — look through all five lenses before walking away',
      body: 'Each telescope points at a specific ridge platform and displays a target body silhouette or pose cue. Scout where those platforms sit before splitting the team.',
    },
    {
      title: 'Hint 2 — call out poses from the telescope’s camera frame',
      body: 'When a poser faces back toward the telescopes, their personal left arm appears on the right side of the spotter’s lens. Call out "raise the arm on the uphill/cliff side" rather than "left arm."',
    },
    {
      title: 'Hint 3 — turn on v1.6.0 First Person Arm Movement',
      body: 'Open Settings and enable First Person Arm Movement so the posing player can visually check their own raised or angled arms without guessing in first person.',
    },
  ],
  navigationMethods: [
    {
      title: 'Belt-clipped Walkie-Talkie + v1.6.0 arm view (recommended)',
      body: 'Equip matching Walkie-Talkies on Belts before splitting so the telescope spotter can fine-tune arm angles in real time while the poser keeps both hands free to emote and carry the Gesture Peg back.',
    },
    {
      title: 'Fixed Megaphone & jump confirmations',
      body: 'If you arrived without radios, use the nearby overlook Megaphone (voice reach boosted in patch 1.5.1) for instructions and have the distant poser jump twice to confirm before freezing into the pose.',
    },
  ],
  worldVariants: {
    twoPlayer: 'One player operates all five telescopes sequentially while the second player hikes between the target posing perches.',
    threePlayer: 'Keep one telescope spotter and place two posers on separate perches to cut hiking time and handle multi-figure frames quickly.',
    fourPlus: 'Pre-position walkers across the visible platforms so the spotter can verify and lock all five telescope poses in one continuous sweep.',
  },
  prerequisites: [
    'Unlock the Green Tower chairlift (or hike the central mountain ridge) to reach the five-telescope highland overlook.',
    'Turn on First Person Arm Movement in Big Walk v1.6.0 settings so posers can verify their own arm gestures.',
    'Bring a paired Walkie-Talkie or locate the overlook Megaphone before sending posers across the valley.',
  ],
  roleAssignments: [
    {
      title: 'Telescope spotter',
      body: 'Cycle through scopes 1 to 5, guide teammates onto the exact visible pedestal, and call out arm positions using terrain landmarks (uphill/downhill side) rather than mirrored left/right.',
    },
    {
      title: 'Mountain poser(s)',
      body: 'Stand centered in the lens frame, adjust arm raises, crouch, or facing direction one axis at a time, and hold completely still for two seconds once the spotter calls "match."',
    },
    {
      title: 'Peg & reward carrier',
      body: 'Secure the released red gourd — plus any portable Gesture Peg needed for Forget-Me-Not or Four-Piece — onto a Backpack for the descent.',
    },
  ],
  steps: [],
  commonFailures: [
    {
      problem: 'The pose looks right to the spotter, but the telescope stage does not register',
      fix: 'Check mirrored arm sides first: when facing back toward the telescope, raise the opposite arm or anchor callouts to terrain ("raise the arm closest to Green Tower") and hold still without stepping off the marker.',
    },
    {
      problem: 'The poser cannot tell how high their own arms are raised in first person',
      fix: 'Enable First Person Arm Movement in Settings (official quality-of-life feature added in Big Walk v1.6.0) so your hands and arm angles render directly in your viewport.',
    },
    {
      problem: 'The poser cannot hear the telescope spotter across the canyon',
      fix: 'Proximity voice fades over mountain gaps. Step onto the fixed Megaphone stand (projection distance increased in patch 1.5.1) or clip a matched Walkie-Talkie pair onto your Belts.',
    },
    {
      problem: 'You came here for Forget-Me-Not or Four-Piece and took the wrong gesture piece',
      fix: 'Compare the portable gesture clue directly against the photo you took of your current host world’s console or blue-stairs placard — exact requested poses adapt to 2-player, 3-player, and 4+ worlds.',
    },
  ],
  recoveryHeading: 'If a telescope pose will not lock in or a Gesture Peg is missing',
  testedPlatforms: [],
  gameVersion: '1.6.0',
  verifiedAt: null,
  faqs: [
    {
      question: 'Where is the Telescope Pose / Gesture puzzle located in Big Walk?',
      answer: 'The five-telescope pose station sits in the central-to-Green Tower highlands overlooking across-valley mountain perches. Riding the unlocked Green Tower chairlift is the fastest repeatable approach.',
    },
    {
      question: 'How do you see your own arms while posing in Big Walk?',
      answer: 'Update to Big Walk v1.6.0 and turn on the First Person Arm Movement option in Settings, which lets you inspect your own raised arms and hand gestures in first person.',
    },
    {
      question: 'Is the 5-Telescope Mountain where you get the Gesture Peg for Forget-Me-Not and Four-Piece?',
      answer: 'Yes. Player guides and Steam solution threads corroborate the five-telescope mountain puzzle as the primary source area for portable body-pose / gesture clues used in both the Four-Piece blue platform and Forget-Me-Not peninsula console.',
    },
  ],
  sourceCheckedAt: '2026-12-12',
  platforms: [
    'Official PC, Mac, PS5, and Nintendo Switch 2 releases',
    'Steam Community and r/BigWalk cross-island clue threads',
  ],
  playerCount: 'Requires at least 2 players (1 telescope spotter + 1 mountain poser); 3–4+ players speed up multi-perch positioning.',
  evidenceNote:
    'Steam Community and r/BigWalk Four-Piece / Forget-Me-Not threads independently identify the five-telescope mountain puzzle where players pose while a teammate watches through five telescopes. Official House House v1.5.1 and v1.6.0 patch notes document extended megaphone voice reach and the First Person Arm Movement toggle.',
  hint: 'Facing back toward the scopes flips left and right in the viewfinder — call out "cliff-side arm" vs. "valley-side arm" and hold each pose completely still.',
  solutionSteps: [
    {
      title: 'Reach the 5-telescope highland station together',
      body: 'Take the Green Tower chairlift or central ridge path up to the row of five mounted telescopes, and inspect all five viewfinders first so everyone sees which mountain perches are involved.',
    },
    {
      title: 'Enable First Person Arm Movement & long-range comms',
      body: 'Have every poser switch on First Person Arm Movement (v1.6.0) in Settings, and test either a matched Walkie-Talkie pair (clipped to Belts for hands-free movement) or the nearby fixed Megaphone.',
    },
    {
      title: 'Send posers to the first visible lens marker',
      body: 'Keep one spotter behind Telescope 1 to guide the hiking player onto the exact rock or pedestal framed inside the crosshairs.',
    },
    {
      title: 'Align body facing, crouch, and arm angles via terrain cues',
      body: 'Call out adjustments using world landmarks ("face the scopes, raise the Green-Tower-side arm high, keep the valley-side arm down") so mirrored camera perspective never causes confusion.',
    },
    {
      title: 'Hold still to lock all five scopes in sequence',
      body: 'Once a pose matches the silhouette, freeze in place until the mechanism confirms, then advance through Telescopes 2 through 5 using the same terrain-anchored callouts.',
    },
    {
      title: 'Bank the red gourd & pack any needed Gesture Peg',
      body: 'Collect the standard red puzzle reward from the clamp. If your group is also mid-run on Forget-Me-Not or the Four-Piece blue platform, verify the matching portable gesture piece against your console photo and stow it on a Backpack.',
    },
  ],
  screenshotRequests: [
    { label: 'Five-telescope row', description: 'Capture of the five mounted highland telescopes and nearby megaphone overlook.' },
    { label: 'Viewfinder pose match', description: 'Capture through one telescope lens showing a teammate aligning their arm pose on the distant perch.' },
    { label: 'Reward & Gesture Peg', description: 'Capture of the unlocked red reward clamp and portable gesture clue pickup.' },
  ],
  sources: [
    {
      title: 'Puzzle next to Moon on a Stick? (5-telescope mountain gesture source)',
      publisher: 'Steam Community',
      url: 'https://steamcommunity.com/app/1478500/discussions/0/591812126801313204/',
    },
    {
      title: 'Need help solving a challenge (gesture & cross-island clue types)',
      publisher: 'r/BigWalk',
      url: 'https://www.reddit.com/r/BigWalk/comments/1vj5lux/need_help_solving_a_challenge/',
    },
    {
      title: 'Big Walk Version History (v1.6.0 First Person Arm Movement & v1.5.1 Megaphone)',
      publisher: 'House House and Panic',
      url: 'https://bigwalk.game/history/',
    },
    {
      title: 'Big Walk FAQ',
      publisher: 'House House and Panic',
      url: 'https://bigwalk.game/faq/',
    },
  ],
  lastVerified: 'Steam gesture-source thread, r/BigWalk reports, and official v1.6.0 patch history cross-checked on 2026-12-12',
  updated: '2026-12-12',
  readTime: '6 min read',
  imageAlt: 'Big Walk five-telescope mountain pose and gesture puzzle overlook',
  assetRequirement: 'telescope-pose-gesture-mountain.webp',
  relatedSlugs: [
    {
      slug: 'puzzles/peg-puzzle',
      relationType: 'Returning a Gesture Peg?',
      reason: 'Carry your matched pose peg back to the coastal peninsula Forget-Me-Not console without mixing up slot order.',
    },
    {
      slug: 'puzzles/blue-platform-four-piece',
      relationType: 'Filling the weather-balloon stairs?',
      reason: 'Combine the 5-telescope gesture insert with the shape, abstract, and glass-house sound inserts.',
    },
    {
      slug: 'items',
      relationType: 'Need hands-free canyon comms?',
      reason: 'Clip an active Walkie-Talkie onto a teammate’s Belt so mountain posers can hear telescope callouts with both hands free.',
    },
  ],
};
