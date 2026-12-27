/* =====================================================================
   Mystery Manor Escape — Overarching Manor Story & Per-Room Backstories
   Pure Node-testable module (zero Three.js or DOM imports).
   Every room has a warm, non-scary BC character, theme, purpose,
   milestone beats, and personalized victory epilogue!
   ===================================================================== */

export const MANOR_STORY = {
  title: 'The Lantern Parade Mystery',
  subtitle:
    'Grandma Clara hid 4 Golden Keys across Mystery Manor to protect her festival treasures. Help her animal friends search each room, use your hands, and unlock the Lantern Parade!',
};

export const ROOM_STORIES = {
  bakery: {
    roomId: 'bakery',
    chapterLabel: 'Chapter 1 of 4',
    themeTag: 'Warm Sunrise Bakery',
    characterName: 'Chef Barnaby Bear',
    characterEmoji: '🐻',
    characterRole: 'Head Baker',
    introTitle: 'The Missing Golden Whisk Key!',
    introBody:
      'Oh hello, detective! Tonight is Grandma Clara’s Lantern Parade, and I locked our prize Starlight Cupcakes inside the Recipe Safe — then bumped my head and forgot the code! My coin pouch slipped somewhere under a rug, and my secret numbers are hidden around the kitchen. Can you use your hands to search the room and help me open the safe?',
    goalSummary: 'Find the Coin Pouch, balance the frosting, crank the gear box, and unlock the Recipe Safe for the Golden Whisk Key!',
    beats: {
      rug: '🐻 Barnaby: "Aha! My lucky Coin Pouch was hiding under that rug corner the whole time!"',
      painting: '🐻 Barnaby: "Sneaky me! I tucked today’s Order Ticket and Safe #2 behind the painting!"',
      crate: '🐻 Barnaby: "Oof, strong push! Safe #3 is painted right on that floor tile."',
      cupboard: '🐻 Barnaby: "The Pantry Cupboard is open — grab that shiny Brass Gear off the shelf!"',
      firstSolve: '🐻 Barnaby: "Woo-hoo! One machine fixed — I can almost smell the cupcakes!"',
      masterKey: '🐻 Barnaby: "You got the Golden Whisk Key! Unlock the door so we can join the parade!"',
    },
    victoryTitle: 'Barnaby’s Cupcakes Are Saved!',
    victoryBody:
      'Chef Barnaby Bear cheers and hands you a warm maple cupcake wrapped in gold ribbon. Next stop: climb the ladder to Professor Hoot’s Treehouse Library!',
    nextTeaser: 'Next Chapter: Help Professor Hoot sort the wind-scattered BC storybooks!',
  },
  library: {
    roomId: 'library',
    chapterLabel: 'Chapter 2 of 4',
    themeTag: 'Sunlit Treehouse Library',
    characterName: 'Professor Hoot',
    characterEmoji: '🦉',
    characterRole: 'Cedar Owl Librarian',
    introTitle: 'The Wind-Scattered Trail Map!',
    introBody:
      'Whoo-hoo, welcome up to the treetops! A playful afternoon breeze blew my rarest BC storybooks out of order and knocked my secret Cedar Owl Chest shut. My Magnifying Lens vanished under the rug, and the BC Explorer Map only shows its glowing route through the lens. Give me a hand restoring my cozy study!',
    goalSummary: 'Sort the books, reveal the invisible-ink BC Wall Map, spin the brass cipher rings, and claim the Sapphire Owl Key!',
    beats: {
      rug: '🦉 Prof. Hoot: "Splendid eyes! That Magnifying Lens reads invisible ink on the wall map!"',
      painting: '🦉 Prof. Hoot: "Behind my portrait! Remember that digit for the Cedar Owl Chest."',
      crate: '🦉 Prof. Hoot: "Good heave! That old Story Trunk hid Chest #2 underneath."',
      cupboard: '🦉 Prof. Hoot: "Splendid! Pick up the Golden Quill to unlock the Cipher Scroll Desk."',
      map: '🦉 Prof. Hoot: "Look at that shimmering BC trail! Your Clue Journal saved every step."',
      firstSolve: '🦉 Prof. Hoot: "Hoot-hooray! The treehouse shelves are humming with magic again!"',
      masterKey: '🦉 Prof. Hoot: "The Sapphire Owl Key is yours! Step through the door to the Greenhouse!"',
    },
    victoryTitle: 'The Treehouse Archives Shine!',
    victoryBody:
      'Professor Hoot polishes his spectacles proudly and stamps your detective passport. Down below, Flora’s sunlit glass greenhouse needs your help!',
    nextTeaser: 'Next Chapter: Help Flora guide her Monarch butterflies into the garden!',
  },
  greenhouse: {
    roomId: 'greenhouse',
    chapterLabel: 'Chapter 3 of 4',
    themeTag: 'Botanical Glass Studio',
    characterName: 'Flora',
    characterEmoji: '🦋',
    characterRole: 'Meadow Botanist',
    introTitle: 'The Sunbeam Rainbow Gate!',
    introBody:
      'I’m so glad you’re here! My newly hatched Monarch butterflies are eager to flutter out to the Lantern Parade garden, but the skylight prisms shifted and the Prism Flower Key is tucked inside my painted Easel Lock. Move the heavy planter, mix the colored sunbeams, and ring the chimes to wake the rainbow!',
    goalSummary: 'Order the specimen jars, bounce & mix the sunbeam prism, play the chime melody, and unlock the Prism Flower Key!',
    beats: {
      painting: '🦋 Flora: "Behind the botanical canvas — my rainbow melody and lock digit!"',
      crate: '🦋 Flora: "Nice slide! Pick up the glowing Sun Prism right beside the floor tile!"',
      cupboard: '🦋 Flora: "Grab the Specimen Jar and Chime Mallet from the garden shelf!"',
      firstSolve: '🦋 Flora: "Look how happily the butterflies flutter when a puzzle unlocks!"',
      masterKey: '🦋 Flora: "The Prism Flower Key glows with sunshine! Let’s head up to the Grand Attic!"',
    },
    victoryTitle: 'The Butterflies Take Flight!',
    victoryBody:
      'All three shimmering butterflies dance joyfully through the open glass door! Only one sunlit room remains at the very top of Mystery Manor.',
    nextTeaser: 'Final Chapter: Join Grandma Clara in the Grand Curiosity Attic!',
  },
  attic: {
    roomId: 'attic',
    chapterLabel: 'Chapter 4 of 4 · Finale',
    themeTag: 'Grand Observatory Loft',
    characterName: 'Grandma Clara',
    characterEmoji: '👵',
    characterRole: 'Manor Clockmaker',
    introTitle: 'The Grand Lantern Parade Key!',
    introBody:
      'Welcome to my Observatory Loft, clever explorer! I saved the very best mystery for last. Every single BC detective craft — coins, stories, gears, maps, sunbeams, and chimes — links together up here to unlock the Grand Master Key. Gather all your friends’ wisdom and open the balcony to the Lantern Parade!',
    goalSummary: 'Chain all 6 BC skills together in one big adventure to claim the Grand Master Key!',
    beats: {
      rug: '👵 Clara: "A penny saved! Tuck that Coin Pouch in your hand for the Starlight Register."',
      painting: '👵 Clara: "Every secret up here dances together — keep that note in your Journal!"',
      cupboard: '👵 Clara: "Wonderful! The Relic Cabinet holds both your Brass Gear and Sun Prism!"',
      map: '👵 Clara: "The BC Trail glows bright as starlight under your Magnifying Lens!"',
      firstSolve: '👵 Clara: "Just like a master clockmaker — one piece clicks right into the next!"',
      masterKey: '👵 Clara: "You found the Grand Master Key! Open the door and light up the sky!"',
    },
    victoryTitle: 'The Lantern Parade Begins!',
    victoryBody:
      'Grandma Clara, Chef Barnaby, Professor Hoot, and Flora cheer as golden lanterns float over Mystery Manor. You mastered every room with your own two hands!',
    nextTeaser: 'Replay any room anytime — fresh puzzles and clues are generated every visit!',
  },
};

export function getRoomStory(roomId) {
  return ROOM_STORIES[roomId] || ROOM_STORIES.bakery;
}
