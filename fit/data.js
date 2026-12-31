/* Repped seed library. Equipment is Tyler's apartment gym only. */
'use strict';
window.REPPED_DATA = (() => {
  const EX = [
    { id: 'db-bench', name: 'DB Bench Press', muscle: 'chest', eq: 'db', unit: 'lb', pair: true },
    { id: 'chest-press', name: 'Chest Press Machine', muscle: 'chest', eq: 'machine', unit: 'lb' },
    { id: 'incline-db', name: 'Incline DB Press', muscle: 'chest', eq: 'db', unit: 'lb', pair: true },
    { id: 'db-fly', name: 'DB Fly', muscle: 'chest', eq: 'db', unit: 'lb', pair: true },
    { id: 'pushup', name: 'Push-Up', muscle: 'chest', eq: 'bw', unit: 'bw' },
    { id: 'db-shoulder', name: 'Seated DB Shoulder Press', muscle: 'shoulders', eq: 'db', unit: 'lb', pair: true },
    { id: 'db-lat', name: 'DB Lateral Raise', muscle: 'shoulders', eq: 'db', unit: 'lb', pair: true },
    { id: 'db-rear', name: 'DB Rear-Delt Fly', muscle: 'shoulders', eq: 'db', unit: 'lb', pair: true },
    { id: 'arnold', name: 'Arnold Press', muscle: 'shoulders', eq: 'db', unit: 'lb', pair: true },
    { id: 'cable-lat', name: 'Cable Lateral Raise', muscle: 'shoulders', eq: 'cable', unit: 'lb' },
    { id: 'pushdown', name: 'Cable Tricep Pushdown', muscle: 'arms', eq: 'cable', unit: 'lb' },
    { id: 'oh-tri', name: 'DB Overhead Tricep Extension', muscle: 'arms', eq: 'db', unit: 'lb' },
    { id: 'db-curl', name: 'DB Curl', muscle: 'arms', eq: 'db', unit: 'lb', pair: true },
    { id: 'hammer', name: 'Hammer Curl', muscle: 'arms', eq: 'db', unit: 'lb', pair: true },
    { id: 'cable-curl', name: 'Cable Curl', muscle: 'arms', eq: 'cable', unit: 'lb' },
    { id: 'lat-pulldown', name: 'Lat Pulldown', muscle: 'back', eq: 'machine', unit: 'lb' },
    { id: 'cable-row', name: 'Seated Cable Row', muscle: 'back', eq: 'cable', unit: 'lb' },
    { id: 'one-arm-row', name: 'One-Arm DB Row', muscle: 'back', eq: 'db', unit: 'lb', side: true },
    { id: 'db-pullover', name: 'DB Pullover', muscle: 'back', eq: 'db', unit: 'lb' },
    { id: 'straight-arm', name: 'Straight-Arm Cable Pulldown', muscle: 'back', eq: 'cable', unit: 'lb' },
    { id: 'face-pull', name: 'Cable Face Pull', muscle: 'back', eq: 'cable', unit: 'lb' },
    { id: 'hip-thrust', name: 'DB Hip Thrust', muscle: 'glutes', eq: 'db', unit: 'lb' },
    { id: 'cable-kick', name: 'Cable Kickback', muscle: 'glutes', eq: 'cable', unit: 'lb', side: true },
    { id: 'glute-bridge', name: 'Glute Bridge', muscle: 'glutes', eq: 'bw', unit: 'bw' },
    { id: 'bss', name: 'Bulgarian Split Squat', muscle: 'quads', eq: 'db', unit: 'lb', pair: true, side: true },
    { id: 'rdl', name: 'DB Romanian Deadlift', muscle: 'hams', eq: 'db', unit: 'lb', pair: true },
    { id: 'lunge', name: 'Walking Lunge', muscle: 'quads', eq: 'db', unit: 'lb', pair: true, side: true },
    { id: 'leg-curl', name: 'Leg Curl', muscle: 'hams', eq: 'machine', unit: 'lb' },
    { id: 'leg-ext', name: 'Leg Extension', muscle: 'quads', eq: 'machine', unit: 'lb' },
    { id: 'goblet', name: 'Goblet Squat', muscle: 'quads', eq: 'db', unit: 'lb' },
    { id: 'step-up', name: 'DB Step-Up', muscle: 'quads', eq: 'db', unit: 'lb', pair: true, side: true },
    { id: 'rev-lunge', name: 'Reverse Lunge', muscle: 'quads', eq: 'db', unit: 'lb', pair: true, side: true },
    { id: 'sl-rdl', name: 'Single-Leg DB RDL', muscle: 'hams', eq: 'db', unit: 'lb', side: true },
    { id: 'calf', name: 'DB Calf Raise', muscle: 'quads', eq: 'db', unit: 'lb', pair: true },
    { id: 'plank', name: 'Plank', muscle: 'core', eq: 'bw', unit: 'sec' },
    { id: 'russian', name: 'Russian Twist', muscle: 'core', eq: 'db', unit: 'lb' },
    { id: 'leg-raise', name: 'Leg Raise', muscle: 'core', eq: 'bw', unit: 'bw' },
    { id: 'dead-bug', name: 'Dead Bug', muscle: 'core', eq: 'bw', unit: 'bw' },
    { id: 'cable-crunch', name: 'Cable Crunch', muscle: 'core', eq: 'cable', unit: 'lb' },
    { id: 'side-plank', name: 'Side Plank', muscle: 'core', eq: 'bw', unit: 'sec', side: true },
    { id: 'treadmill', name: 'Treadmill', muscle: 'cardio', eq: 'cardio', unit: 'min' },
    { id: 'stairs', name: 'Stair Stepper', muscle: 'cardio', eq: 'cardio', unit: 'min' },
    { id: 'bike', name: 'Bike', muscle: 'cardio', eq: 'cardio', unit: 'min' },
    { id: 'walk', name: 'Walk', muscle: 'cardio', eq: 'cardio', unit: 'min' }
  ];
  const byId = Object.fromEntries(EX.map(e => [e.id, e]));

  const slot = (id, sets, min, max, extra = {}) => ({ id, sets, min, max, ...extra });
  const PLAN = {
    1: { key: 'push', name: 'Push', couple: false, items: [
      slot('db-bench', 3, 8, 10), slot('chest-press', 3, 10, 12), slot('db-shoulder', 3, 8, 10),
      slot('db-lat', 3, 12, 15), slot('pushdown', 3, 12, 12)
    ]},
    2: { key: 'pull', name: 'Pull', couple: false, items: [
      slot('lat-pulldown', 3, 8, 10), slot('cable-row', 3, 10, 12), slot('one-arm-row', 3, 10, 10),
      slot('db-rear', 3, 15, 15), slot('db-curl', 3, 10, 12)
    ]},
    3: { key: 'legs', name: 'Couple Legs & Glutes', couple: true, items: [
      slot('hip-thrust', 3, 12, 12), slot('cable-kick', 3, 15, 15), slot('bss', 3, 10, 10),
      slot('rdl', 3, 8, 10), slot('lunge', 3, 10, 10), slot('leg-curl', 3, 12, 12),
      slot('glute-bridge', 2, 20, 20)
    ], finisher: true },
    4: { key: 'upper', name: 'Upper', couple: false, items: [
      slot('incline-db', 3, 10, 10), slot('lat-pulldown', 3, 10, 10), slot('db-shoulder', 3, 10, 10),
      slot('cable-row', 3, 12, 12), slot('db-curl', 2, 12, 12), slot('pushdown', 2, 12, 12)
    ]},
    5: { key: 'full', name: 'Couple Full Body', couple: true, items: [
      slot('db-bench', 3, 8, 10), slot('lat-pulldown', 3, 8, 10), slot('db-shoulder', 3, 8, 10),
      slot('cable-row', 3, 10, 12), slot('stairs', 1, 10, 10)
    ], finisher: true },
    6: { key: 'weekend', name: 'Weekend', couple: true, rest: true, items: [
      slot('walk', 1, 20, 30)
    ]},
    0: { key: 'weekend', name: 'Weekend', couple: true, rest: true, items: [
      slot('walk', 1, 20, 30)
    ]}
  };

  const LAST = { 'db-bench': 25, 'db-shoulder': 25, 'lat-pulldown': 55, 'cable-row': 55, 'db-curl': 25 };

  const FINISHER = {
    name: 'Partner Core Finisher',
    rounds: 3,
    moves: [
      { id: 'plank', label: '30 sec plank facing each other', target: '30 sec' },
      { id: 'russian', label: '15 Russian twists, pass one dumbbell', target: '15' },
      { id: 'leg-raise', label: '12 leg raises', target: '12' }
    ]
  };

  const IDEAS = [
    { id: 'idea-push', name: 'Push', tag: 'push', mins: 45, items: PLAN[1].items },
    { id: 'idea-pull', name: 'Pull', tag: 'pull', mins: 45, items: PLAN[2].items },
    { id: 'idea-legs', name: 'Legs And Glutes', tag: 'legs', mins: 50, couple: true, items: PLAN[3].items },
    { id: 'idea-upper', name: 'Upper', tag: 'upper', mins: 45, items: PLAN[4].items },
    { id: 'idea-lower', name: 'Lower', tag: 'lower', mins: 45, items: [
      slot('goblet', 3, 10, 12), slot('rdl', 3, 8, 10), slot('leg-ext', 3, 12, 15),
      slot('leg-curl', 3, 12, 12), slot('calf', 3, 12, 15)
    ]},
    { id: 'idea-glutes', name: 'Glute Focus', tag: 'glutes', mins: 40, couple: true, items: [
      slot('hip-thrust', 4, 10, 12), slot('cable-kick', 3, 12, 15), slot('bss', 3, 10, 12),
      slot('glute-bridge', 3, 15, 20)
    ]},
    { id: 'idea-core', name: 'Core', tag: 'core', mins: 15, items: [
      slot('plank', 3, 30, 45), slot('dead-bug', 3, 10, 12), slot('cable-crunch', 3, 12, 15), slot('side-plank', 2, 20, 30)
    ]},
    { id: 'idea-cardio', name: 'Cardio Mix', tag: 'cardio', mins: 25, items: [
      slot('stairs', 1, 10, 12), slot('bike', 1, 10, 12)
    ]},
    { id: 'idea-couple', name: 'Couple Full Body', tag: 'couple', mins: 45, couple: true, items: PLAN[5].items },
    { id: 'idea-quick-push', name: 'Quick Push 30', tag: 'quick', mins: 30, items: [
      slot('db-bench', 3, 8, 10), slot('db-shoulder', 3, 8, 10), slot('pushdown', 2, 12, 12)
    ]},
    { id: 'idea-quick-pull', name: 'Quick Pull 30', tag: 'quick', mins: 30, items: [
      slot('lat-pulldown', 3, 8, 10), slot('cable-row', 3, 10, 12), slot('db-curl', 2, 10, 12)
    ]},
    { id: 'idea-quick-legs', name: 'Quick Legs 30', tag: 'quick', mins: 30, items: [
      slot('goblet', 3, 10, 12), slot('rdl', 3, 8, 10), slot('leg-curl', 2, 12, 12)
    ]}
  ];

  const meal = (id, slotName, name, kcal, protein, carbs, fat, her, cook, ingredients, steps, extra = {}) =>
    ({ id, slot: slotName, name, kcal, protein, carbs, fat, her, cook, ingredients, steps, cuisine: extra.cuisine || 'american', eggs: !!extra.eggs, tryNew: !!extra.tryNew });

  const MEALS = [
    meal('b-chicken-rice', 'breakfast', 'Chicken Breakfast Rice Bowl', 524, 46, 58, 12, 'Megan: 4 oz chicken, ¾ cup rice, extra broccoli.', '12 min leftover or 25 min fresh',
      ['chicken breast', 'rice', 'broccoli', 'salsa'],
      '6 oz cooked chicken, 1¼ cups rice, 1 cup broccoli, salsa. Reheat rice and chicken; steam broccoli.', { cuisine: 'american' }),
    meal('b-steak-potato', 'breakfast', 'Steak And Potato Hash', 542, 44, 42, 22, 'Megan: 4 oz steak, one small potato.', '20 min',
      ['sirloin', 'potato', 'onion', 'peppers'],
      '6 oz sirloin, 250 g diced potato, onion, peppers. Crisp the potatoes, then sear the steak.', { cuisine: 'american' }),
    meal('b-turkey-potato', 'breakfast', 'Turkey Potato Skillet', 488, 42, 44, 16, 'Megan: 4 oz turkey, skip the extra potato.', '18 min',
      ['ground turkey', 'potato', 'kale', 'salsa'],
      '6 oz 93% ground turkey, 200 g potato, handful of kale, salsa.', { cuisine: 'american' }),
    meal('b-salmon-potato', 'breakfast', 'Salmon Potato Plate', 518, 40, 40, 22, 'Megan: 4 oz salmon, half the potato.', '18 min',
      ['salmon', 'potato', 'asparagus', 'lemon'],
      '5 oz salmon, 200 g potato, asparagus, lemon.', { cuisine: 'american' }),
    meal('b-eggs', 'breakfast', 'Eggs And Potatoes', 512, 36, 38, 24, 'Megan: 2 eggs, one small potato. Eggs are a sometimes breakfast, not the default.', '12 min',
      ['eggs', 'potato', 'kale', 'salsa'],
      '3 eggs, 200 g potato, kale, salsa. Use this once or twice a week, not every morning.', { cuisine: 'american', eggs: true }),
    meal('l-chicken-rice', 'lunch', 'Chicken Rice Bowl', 632, 52, 70, 16, 'Megan: 4 oz chicken, ¾ cup rice, extra broccoli.', '25 min or meal prep',
      ['chicken breast', 'rice', 'broccoli', 'olive oil'],
      '6 oz cooked chicken, 1½ cups rice, 1½ cups broccoli, 1 tsp oil.', { cuisine: 'american' }),
    meal('l-caesar', 'lunch', 'Chicken Caesar Wrap', 592, 48, 46, 24, 'Megan: one wrap, extra kale, light dressing.', '10 min',
      ['chicken breast', 'tortillas', 'kale', 'parmesan', 'caesar dressing'],
      '6 oz chicken, 2 wraps, kale or romaine, 1 tbsp parm, 1 tbsp Caesar dressing.', { cuisine: 'american' }),
    meal('l-kale', 'lunch', 'Chicken Kale Salad', 528, 50, 28, 24, 'Megan: 4 oz chicken, bigger pile of kale, half the potato if you add one.', '15 min',
      ['chicken breast', 'kale', 'potato', 'olive oil', 'lemon'],
      '6 oz chicken over a big kale salad, 150 g potato on the side, lemon and 1 tsp oil.', { cuisine: 'american' }),
    meal('l-steak-rice', 'lunch', 'Steak Rice Bowl', 664, 50, 62, 24, 'Megan: 4 oz steak, ¾ cup rice, extra cabbage.', '20 min',
      ['sirloin', 'rice', 'cabbage', 'broccoli'],
      '6 oz sirloin, 1¼ cups rice, shredded cabbage, broccoli.', { cuisine: 'american' }),
    meal('l-turkey-burger', 'lunch', 'Turkey Burger And Potatoes', 640, 48, 58, 24, 'Megan: one turkey patty, no extra potato, side of kale.', '20 min',
      ['ground turkey', 'burger buns', 'potato', 'kale', 'tomato'],
      '6 oz turkey patty, bun, 200 g potato, kale, tomato.', { cuisine: 'american' }),
    meal('l-cabbage', 'lunch', 'Turkey Cabbage Bowl', 554, 46, 52, 18, 'Megan: 4 oz turkey, extra cabbage, ¾ cup rice.', '20 min',
      ['ground turkey', 'cabbage', 'rice', 'salsa'],
      '6 oz ground turkey, 2 cups cabbage, 1 cup rice, salsa.', { cuisine: 'american' }),
    meal('d-salmon', 'dinner', 'Salmon, Potatoes, Asparagus', 664, 48, 55, 28, 'Megan: 4 oz salmon, smaller potato, extra asparagus.', '25 min',
      ['salmon', 'potato', 'asparagus', 'olive oil', 'lemon'],
      '6 oz salmon, 250 g potato, asparagus, lemon, 1 tsp oil.', { cuisine: 'american' }),
    meal('d-fajitas', 'dinner', 'Chicken Fajitas', 596, 50, 54, 20, 'Megan: 2 small tortillas, extra peppers, 4 oz chicken.', '30 min',
      ['chicken breast', 'peppers', 'onion', 'tortillas', 'salsa'],
      '6 oz chicken, peppers, onion, 3 tortillas, salsa.', { cuisine: 'american' }),
    meal('d-steak', 'dinner', 'Steak, Potatoes, Asparagus', 660, 52, 50, 28, 'Megan: 4 oz steak, one small potato, extra asparagus.', '25 min',
      ['sirloin', 'potato', 'asparagus', 'olive oil'],
      '6 oz sirloin, 250 g potato, asparagus, 1 tsp oil.', { cuisine: 'american' }),
    meal('d-burgers', 'dinner', 'Beef Burgers And Potatoes', 730, 48, 58, 34, 'Megan: one smaller patty, skip the extra potato, side of kale salad.', '25 min',
      ['ground beef', 'burger buns', 'potato', 'kale', 'tomato'],
      '6 oz 90% beef patty, bun, 200 g potato, kale salad, tomato.', { cuisine: 'american' }),
    meal('d-squash', 'dinner', 'Turkey Spaghetti Squash', 540, 48, 42, 20, 'Megan: 4 oz turkey, extra squash, less parm.', '35 min',
      ['spaghetti squash', 'ground turkey', 'marinara', 'parmesan', 'broccoli'],
      'Roast one spaghetti squash. 6 oz turkey in marinara, broccoli, 1 tbsp parm.', { cuisine: 'italian' }),
    meal('d-clams', 'dinner', 'Pasta With Clams', 640, 46, 78, 16, 'Megan: 1 cup pasta, extra clams and broth, side of kale.', '25 min',
      ['pasta', 'clams', 'garlic', 'white wine or broth', 'parsley', 'olive oil'],
      '2 cups cooked pasta, 12 oz clams, garlic, broth, parsley, 1 tsp oil.', { cuisine: 'italian' }),
    meal('d-mussels', 'dinner', 'Mussels, Cabbage, Potatoes', 582, 44, 52, 22, 'Megan: extra mussels and cabbage, one small potato.', '25 min',
      ['mussels', 'cabbage', 'potato', 'garlic', 'white wine or broth', 'olive oil'],
      '1 lb mussels, 2 cups cabbage, 200 g potato, garlic, broth, 1 tsp oil.', { cuisine: 'italian' }),
    meal('d-chicken-pasta', 'dinner', 'Chicken Pasta With Broccoli', 656, 52, 76, 16, 'Megan: 1 cup pasta, 4 oz chicken, extra broccoli.', '25 min',
      ['chicken breast', 'pasta', 'broccoli', 'marinara', 'parmesan'],
      '6 oz chicken, 2 cups cooked pasta, broccoli, marinara, 1 tbsp parm.', { cuisine: 'italian' }),
    meal('d-beef-pasta', 'dinner', 'Beef Pasta', 702, 48, 78, 22, 'Megan: 1 cup pasta, extra sauce veg, 4 oz beef.', '25 min',
      ['ground beef', 'pasta', 'marinara', 'kale', 'parmesan'],
      '6 oz 90% beef, 2 cups pasta, marinara, kale wilted in, 1 tbsp parm.', { cuisine: 'italian' }),
    meal('d-turkey-kale', 'dinner', 'Turkey Kale Skillet + Rice', 610, 50, 62, 18, 'Megan: 4 oz turkey, extra kale, ¾ cup rice.', '20 min',
      ['ground turkey', 'kale', 'rice', 'garlic'],
      '6 oz turkey, 3 cups kale, 1¼ cups rice, garlic.', { cuisine: 'american' }),
    meal('s-chicken', 'snack', 'Chicken Rice Cup', 260, 28, 28, 4, 'Megan: half the chicken, skip the rice if she already ate.', '3 min leftover',
      ['chicken breast', 'rice'],
      '4 oz chicken and ½ cup rice.', { cuisine: 'american' }),
    meal('s-turkey', 'snack', 'Turkey Cabbage Cups', 224, 26, 12, 8, 'Megan: half the turkey, extra cabbage.', '5 min',
      ['ground turkey', 'cabbage', 'salsa'],
      '4 oz turkey in cabbage leaves with salsa.', { cuisine: 'american' }),
    meal('s-potato', 'snack', 'Potato And Leftover Steak', 306, 26, 28, 10, 'Megan: half the steak, one small potato.', '8 min',
      ['sirloin', 'potato'],
      '3 oz leftover steak and 150 g potato.', { cuisine: 'american' }),
    meal('s-salmon', 'snack', 'Salmon Potato Bites', 292, 24, 22, 12, 'Megan: half the salmon.', '8 min leftover',
      ['salmon', 'potato', 'lemon'],
      '3 oz salmon and 150 g potato, lemon.', { cuisine: 'american' }),
    meal('n-thai-basil', 'dinner', 'Thai Basil Chicken Rice', 618, 50, 64, 18, 'Megan: 4 oz chicken, ¾ cup rice, extra cabbage.', '20 min',
      ['chicken breast', 'rice', 'cabbage', 'thai basil or regular basil', 'garlic', 'fish sauce', 'chili'],
      'Stir-fry 6 oz chicken with garlic, chili, cabbage, basil, and a splash of fish sauce. Serve over 1¼ cups rice.', { cuisine: 'thai', tryNew: true }),
    meal('n-tikka', 'dinner', 'Chicken Tikka Rice Bowl', 634, 52, 66, 18, 'Megan: 4 oz chicken, ¾ cup rice, extra cucumber and yogurt sauce.', '30 min',
      ['chicken breast', 'rice', 'Greek yogurt', 'tikka or curry spices', 'cucumber', 'onion'],
      'Coat 6 oz chicken in yogurt and spices, roast or pan-sear. Serve with 1¼ cups rice, cucumber, onion.', { cuisine: 'indian', tryNew: true }),
    meal('n-shawarma', 'lunch', 'Chicken Shawarma Kale Bowl', 590, 50, 48, 22, 'Megan: 4 oz chicken, extra kale, half the rice.', '25 min',
      ['chicken breast', 'rice', 'kale', 'shawarma spices', 'cucumber', 'Greek yogurt', 'lemon'],
      'Season 6 oz chicken with shawarma spices. Bowl with 1 cup rice, kale, cucumber, yogurt-lemon sauce.', { cuisine: 'middle-eastern', tryNew: true }),
    meal('n-miso-salmon', 'dinner', 'Miso Salmon Rice Bowl', 666, 46, 62, 26, 'Megan: 4 oz salmon, ¾ cup rice, extra broccoli.', '20 min',
      ['salmon', 'rice', 'broccoli', 'miso', 'soy sauce', 'scallion'],
      'Brush 6 oz salmon with miso and soy, roast 12 min. Serve with 1¼ cups rice and broccoli.', { cuisine: 'japanese', tryNew: true }),
    meal('n-poke', 'lunch', 'Salmon Poke Bowl', 588, 44, 58, 20, 'Megan: 4 oz salmon, extra cabbage and cucumber, ¾ cup rice.', '15 min',
      ['salmon', 'rice', 'cabbage', 'cucumber', 'soy sauce', 'sesame'],
      'Cube 5 oz cooked or quickly seared salmon. Bowl with 1¼ cups rice, cabbage, cucumber, soy, sesame.', { cuisine: 'hawaiian', tryNew: true }),
    meal('n-korean-steak', 'dinner', 'Korean Steak Rice Bowl', 690, 50, 64, 26, 'Megan: 4 oz steak, ¾ cup rice, extra cabbage.', '20 min',
      ['sirloin', 'rice', 'cabbage', 'soy sauce', 'garlic', 'sesame', 'scallion'],
      'Sear 6 oz sirloin in soy, garlic, and sesame. Serve over 1¼ cups rice with cabbage slaw.', { cuisine: 'korean', tryNew: true }),
    meal('n-chimichurri', 'dinner', 'Chimichurri Steak And Potatoes', 662, 52, 46, 30, 'Megan: 4 oz steak, one small potato, extra kale salad.', '25 min',
      ['sirloin', 'potato', 'parsley', 'garlic', 'olive oil', 'vinegar', 'kale'],
      'Sear 6 oz sirloin. Roast 250 g potato. Spoon parsley-garlic chimichurri over the steak, kale on the side.', { cuisine: 'argentinian', tryNew: true }),
    meal('n-korean-beef', 'lunch', 'Korean Beef Rice Bowl', 664, 46, 66, 24, 'Megan: 4 oz beef, ¾ cup rice, extra cabbage.', '20 min',
      ['ground beef', 'rice', 'cabbage', 'soy sauce', 'garlic', 'sesame'],
      'Brown 6 oz 90% beef with soy, garlic, sesame. Serve over 1¼ cups rice with cabbage.', { cuisine: 'korean', tryNew: true }),
    meal('n-turkey-meatballs', 'dinner', 'Turkey Meatballs And Spaghetti Squash', 548, 48, 44, 20, 'Megan: 4 meatballs, extra squash, less parm.', '35 min',
      ['ground turkey', 'spaghetti squash', 'marinara', 'parmesan', 'garlic'],
      'Bake turkey meatballs from 6 oz turkey. Roast spaghetti squash, top with marinara and 1 tbsp parm.', { cuisine: 'italian', tryNew: true }),
    meal('n-coconut-mussels', 'dinner', 'Coconut Curry Mussels And Rice', 624, 44, 58, 24, 'Megan: extra mussels and cabbage, ¾ cup rice.', '25 min',
      ['mussels', 'rice', 'cabbage', 'coconut milk', 'curry paste', 'lime'],
      'Steam 1 lb mussels in light coconut milk and curry paste. Serve with 1 cup rice and cabbage.', { cuisine: 'thai', tryNew: true }),
    meal('n-spanish-clams', 'dinner', 'Spanish Clams And Potatoes', 572, 44, 54, 20, 'Megan: extra clams, one small potato, side of kale.', '25 min',
      ['clams', 'potato', 'garlic', 'olive oil', 'smoked paprika', 'lemon', 'kale'],
      'Steam 12 oz clams with garlic, paprika, and lemon. Serve with 200 g potato and kale.', { cuisine: 'spanish', tryNew: true }),
    meal('n-breakfast-tacos', 'breakfast', 'Turkey Breakfast Tacos', 498, 42, 42, 18, 'Megan: two small tortillas, 4 oz turkey, extra salsa. No eggs unless you want them.', '15 min',
      ['ground turkey', 'tortillas', 'potato', 'salsa', 'cabbage'],
      'Brown 6 oz turkey with diced potato. Fill 3 tortillas, cabbage, salsa.', { cuisine: 'mexican', tryNew: true }),
    meal('n-ginger-chicken', 'lunch', 'Ginger Chicken Cabbage Stir-Fry', 552, 50, 52, 16, 'Megan: 4 oz chicken, extra cabbage, ¾ cup rice.', '20 min',
      ['chicken breast', 'cabbage', 'rice', 'ginger', 'garlic', 'soy sauce'],
      'Stir-fry 6 oz chicken with ginger, garlic, cabbage, soy. Serve with 1¼ cups rice.', { cuisine: 'chinese', tryNew: true })
  ];

  const FOODS = [
    { id: 'f-chicken', name: 'Chicken Breast, Cooked', kcal: 165, protein: 31, unit: '100 g' },
    { id: 'f-rice', name: 'Rice, Cooked', kcal: 130, protein: 2.7, unit: '100 g' },
    { id: 'f-egg', name: 'Egg, Large', kcal: 72, protein: 6.3, unit: '1 egg' },
    { id: 'f-potato', name: 'Potato, Baked', kcal: 93, protein: 2.5, unit: '100 g' },
    { id: 'f-salmon', name: 'Salmon, Cooked', kcal: 208, protein: 22, unit: '100 g' },
    { id: 'f-beef', name: 'Sirloin, Cooked', kcal: 206, protein: 29, unit: '100 g' },
    { id: 'f-turkey', name: 'Ground Turkey, Cooked', kcal: 170, protein: 22, unit: '100 g' },
    { id: 'f-beef-g', name: 'Ground Beef 90%, Cooked', kcal: 176, protein: 20, unit: '100 g' },
    { id: 'f-pasta', name: 'Pasta, Cooked', kcal: 157, protein: 6, unit: '100 g' },
    { id: 'f-squash', name: 'Spaghetti Squash, Cooked', kcal: 31, protein: 0.6, unit: '100 g' },
    { id: 'f-kale', name: 'Kale Salad', kcal: 35, protein: 2.9, unit: '100 g' },
    { id: 'f-cabbage', name: 'Cabbage', kcal: 25, protein: 1.3, unit: '100 g' },
    { id: 'f-broccoli', name: 'Broccoli', kcal: 35, protein: 2.4, unit: '100 g' },
    { id: 'f-asparagus', name: 'Asparagus', kcal: 20, protein: 2.2, unit: '100 g' },
    { id: 'f-clams', name: 'Clams, Cooked', kcal: 148, protein: 26, unit: '100 g' },
    { id: 'f-mussels', name: 'Mussels, Cooked', kcal: 172, protein: 24, unit: '100 g' },
    { id: 'f-wrap', name: 'Chicken Caesar Wrap', kcal: 320, protein: 24, unit: '1 wrap' },
    { id: 'f-burger', name: 'Beef Burger, No Fries', kcal: 450, protein: 28, unit: '1 burger' },
    { id: 'f-fajita', name: 'Chicken Fajita Plate', kcal: 520, protein: 42, unit: '1 plate' }
  ];

  const BEERS = [
    { id: 'beer-light', name: 'Light Beer, 12 oz', kcal: 103, protein: 0.9 },
    { id: 'beer-lager', name: 'Lager, 12 oz', kcal: 153, protein: 1.6 },
    { id: 'beer-ipa', name: 'IPA, 12 oz', kcal: 200, protein: 2 },
    { id: 'beer-stout', name: 'Stout, 12 oz', kcal: 180, protein: 2 },
    { id: 'beer-seltzer', name: 'Hard Seltzer, 12 oz', kcal: 100, protein: 0 },
    { id: 'beer-na', name: 'NA Beer, 12 oz', kcal: 60, protein: 1 }
  ];

  return { EX, byId, PLAN, LAST, FINISHER, IDEAS, MEALS, FOODS, BEERS };
})();
