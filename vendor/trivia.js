/* GirGir's trivia questions (owner, 27 December: a full trivia game whose
   questions never repeat). Loaded only when someone opens Games. All of it
   was written for GirGir: no downloaded question set, nothing fetched.
   Three kinds, all as plain facts below:
     Q      written questions: level|question|right|wrong|wrong|wrong
     PAIRS  a table of facts asked both ways ("Capital of X?", "Y is the
            capital of..."), the wrong answers taken from the same table
     SETS / RANKS / makers   endless: new combinations each time ("Which of
            these is a mammal?", "Which came first?", sums, word puzzles)
   Every question has a key (keyOf); the game keeps the keys each phone has
   seen. Changing a question's words makes it a new question. Adding facts:
   just add lines, then run the check in android-app/scripts/check-trivia.mjs. */
(function () {
'use strict';
const TOPICS = [
  ['world', '\u{1F30D}', 'World'], ['science', '\u{1F52C}', 'Science'], ['animals', '\u{1F43E}', 'Animals'],
  ['history', '\u{1F3DB}\uFE0F', 'History'], ['sport', '\u26BD', 'Sport'], ['screen', '\u{1F3AC}', 'Movies'],
  ['arts', '\u{1F3A8}', 'Arts'], ['food', '\u{1F355}', 'Food'], ['arabia', '\u{1F42A}', 'Arabia'], ['brain', '\u{1F9E0}', 'Brain']
].map(t => ({ id: t[0], icon: t[1], name: t[2] }));

/* ---------------------------------------------------------------- written */
const Q = {
world: `
1|Largest ocean on Earth?|Pacific|Atlantic|Indian|Arctic
1|How many continents are there?|7|5|6|8
1|Highest mountain above sea level?|Everest|K2|Kilimanjaro|Mont Blanc
1|Largest country by area?|Russia|Canada|China|United States
1|Smallest country in the world?|Vatican City|Monaco|San Marino|Malta
1|Which country is shaped like a boot?|Italy|Greece|Spain|Portugal
1|Largest hot desert in the world?|Sahara|Gobi|Kalahari|Atacama
1|Which continent is the coldest?|Antarctica|Europe|Asia|North America
1|Which is the smallest continent?|Australia|Europe|Antarctica|South America
1|Largest island in the world?|Greenland|Madagascar|Borneo|New Guinea
1|Which ocean lies between Africa and Australia?|Indian|Atlantic|Pacific|Arctic
1|The imaginary line around the middle of Earth is the...|Equator|Prime Meridian|Tropic of Cancer|Arctic Circle
1|Which direction does the Sun rise from?|East|West|North|South
1|Which US city is called the Big Apple?|New York|Los Angeles|Chicago|Boston
2|Which country has the most people?|India|China|United States|Indonesia
2|Longest mountain range on land?|Andes|Himalayas|Rockies|Alps
2|Deepest lake in the world?|Baikal|Tanganyika|Superior|Victoria
2|Largest lake in Africa?|Victoria|Tanganyika|Malawi|Chad
2|Which country has the most natural lakes?|Canada|Finland|Russia|Brazil
2|Which sea has water so salty that you float?|Dead Sea|Red Sea|Black Sea|Baltic Sea
2|Which strait separates Spain and Morocco?|Gibraltar|Hormuz|Bosphorus|Malacca
2|Which canal joins the Atlantic and the Pacific?|Panama|Suez|Kiel|Corinth
2|Which canal joins the Mediterranean and the Red Sea?|Suez|Panama|Kiel|Grand Canal
2|Highest mountain in Africa?|Kilimanjaro|Mount Kenya|Toubkal|Meru
2|Highest mountain in South America?|Aconcagua|Chimborazo|Cotopaxi|Huascaran
2|Highest mountain in Japan?|Fuji|Aso|Tate|Asama
2|Which river flows through London?|Thames|Seine|Danube|Rhine
2|Which river flows through Paris?|Seine|Loire|Rhone|Thames
2|Which river flows through Baghdad?|Tigris|Euphrates|Nile|Jordan
2|Which river carries the most water?|Amazon|Nile|Congo|Mississippi
2|Which river carved the Grand Canyon?|Colorado|Mississippi|Rio Grande|Missouri
2|Which city stands on two continents?|Istanbul|Cairo|Moscow|Athens
2|Which country has no rivers?|Saudi Arabia|Iraq|Egypt|Syria
2|Which US state is the largest?|Alaska|Texas|California|Montana
2|Which US state is a chain of islands?|Hawaii|Florida|Alaska|Maine
2|Which country is both in Europe and Asia?|Turkey|Greece|Iran|Poland
2|Which country gave the Statue of Liberty to the USA?|France|Britain|Italy|Spain
2|How many countries share the island of Great Britain?|3|2|4|1
2|Which desert covers much of Mongolia?|Gobi|Sahara|Thar|Namib
2|Which country is called the Land of the Rising Sun?|Japan|China|South Korea|Thailand
3|Which African country was never a European colony?|Ethiopia|Kenya|Ghana|Senegal
3|Which country is completely surrounded by South Africa?|Lesotho|Eswatini|Botswana|Zimbabwe
3|Only two countries in the world are doubly landlocked. One is Uzbekistan. The other?|Liechtenstein|Luxembourg|Laos|Chad
3|Driest desert that is not at the poles?|Atacama|Sahara|Namib|Gobi
3|The deepest known point in the ocean is in which trench?|Mariana|Tonga|Java|Puerto Rico
3|Highest waterfall in the world?|Angel Falls|Niagara Falls|Victoria Falls|Iguazu Falls
3|Which is the only sea with no coast?|Sargasso Sea|Coral Sea|Black Sea|Tasman Sea
3|Which European capital stands on the Danube along with Vienna, Budapest and Belgrade?|Bratislava|Prague|Warsaw|Sofia
3|Which country has the most islands?|Sweden|Indonesia|Philippines|Greece
3|Which of these countries has 12 official languages?|South Africa|Switzerland|Belgium|Canada
3|What was Istanbul called just before it was Istanbul?|Constantinople|Smyrna|Antioch|Ephesus
3|What was Sri Lanka called until 1972?|Ceylon|Siam|Burma|Formosa
3|What was Thailand called until 1939?|Siam|Ceylon|Persia|Malaya
3|Which line of longitude is 0 degrees?|Prime Meridian|Equator|Date Line|Tropic of Capricorn`,
science: `
1|Largest planet in our solar system?|Jupiter|Saturn|Neptune|Earth
1|Which planet is called the Red Planet?|Mars|Venus|Jupiter|Mercury
1|Closest star to Earth?|The Sun|Sirius|Polaris|Alpha Centauri
1|Which gas do plants take in?|Carbon dioxide|Oxygen|Nitrogen|Helium
1|Water boils at sea level at how many \u00B0C?|100|90|80|120
1|Water freezes at how many \u00B0C?|0|10|-10|32
1|What is H2O?|Water|Salt|Oxygen|Sugar
1|Hardest natural material?|Diamond|Gold|Iron|Quartz
1|Which planet is famous for its rings?|Saturn|Mars|Venus|Mercury
1|What pulls things down to the ground?|Gravity|Magnetism|Friction|Electricity
1|Which organ pumps blood?|Heart|Lungs|Liver|Brain
1|How many teeth does a grown-up normally have, wisdom teeth included?|32|28|24|36
1|What do we breathe in to stay alive?|Oxygen|Helium|Hydrogen|Neon
1|Which sense uses the tongue?|Taste|Smell|Touch|Hearing
1|What goes around the Earth?|The Moon|The Sun|Mars|Venus
1|Frozen water is called...|Ice|Steam|Dew|Fog
1|Which is faster?|Light|Sound|A jet plane|A racing car
2|Closest planet to the Sun?|Mercury|Venus|Earth|Mars
2|Hottest planet in our solar system?|Venus|Mercury|Mars|Jupiter
2|Largest organ of the human body?|Skin|Liver|Brain|Heart
2|How many bones does an adult have?|206|186|226|306
2|Longest bone in the body?|Femur|Tibia|Humerus|Fibula
2|Which gas makes up most of the air?|Nitrogen|Oxygen|Carbon dioxide|Argon
2|Which vitamin does sunlight help your skin make?|Vitamin D|Vitamin C|Vitamin A|Vitamin B12
2|Which blood cells fight germs?|White cells|Red cells|Platelets|Plasma
2|What does DNA store?|Genetic information|Energy|Oxygen|Water
2|Which part of the eye is coloured?|Iris|Pupil|Lens|Retina
2|What force slows a sliding box?|Friction|Gravity|Magnetism|Lift
2|What do you call an animal that eats only plants?|Herbivore|Carnivore|Omnivore|Insectivore
2|What do bees collect from flowers?|Nectar|Honey|Sap|Dew
2|What is the process plants use to make food from light?|Photosynthesis|Digestion|Respiration|Fermentation
2|How long does sunlight take to reach Earth?|About 8 minutes|About 8 seconds|About 8 hours|About 1 day
2|Who first explained gravity, helped by a falling apple?|Isaac Newton|Albert Einstein|Galileo|Charles Darwin
2|Who wrote E = mc\u00B2?|Albert Einstein|Isaac Newton|Niels Bohr|Marie Curie
2|What do you call molten rock that reaches the surface?|Lava|Magma|Ash|Basalt
2|Which scale measures how strong an earthquake is?|Richter|Beaufort|Celsius|Mohs
2|What does a thermometer measure?|Temperature|Pressure|Speed|Weight
2|What does a barometer measure?|Air pressure|Temperature|Humidity|Wind speed
2|Which planet spins on its side?|Uranus|Neptune|Saturn|Mars
2|How many chambers does the human heart have?|4|2|3|6
2|What metal is liquid at room temperature?|Mercury|Lead|Tin|Zinc
2|Who was the first person to walk on the Moon?|Neil Armstrong|Buzz Aldrin|Yuri Gagarin|John Glenn
2|Who was the first person in space?|Yuri Gagarin|Neil Armstrong|Alan Shepard|John Glenn
3|How many pairs of chromosomes do people normally have?|23|21|24|46
3|Smallest bone in the body?|Stapes|Patella|Incus|Coccyx
3|Where in the body is the stapes?|Ear|Foot|Hand|Nose
3|What is the pH of pure water?|7|0|5|14
3|Which organ makes insulin?|Pancreas|Liver|Kidney|Spleen
3|What does a Geiger counter detect?|Radiation|Gas|Sound|Magnetism
3|Which part of the cell makes most of its energy?|Mitochondria|Nucleus|Ribosome|Membrane
3|Largest moon of Saturn?|Titan|Europa|Io|Ganymede
3|Largest moon in the solar system?|Ganymede|Titan|Callisto|The Moon
3|Tallest known volcano in the solar system?|Olympus Mons|Mauna Kea|Etna|Vesuvius
3|What is the study of fungi called?|Mycology|Botany|Ecology|Virology
3|What is the study of earthquakes called?|Seismology|Geology|Meteorology|Volcanology
3|What is dry ice made of?|Carbon dioxide|Water|Nitrogen|Salt
3|Which gas gives fizzy drinks their bubbles?|Carbon dioxide|Oxygen|Nitrogen|Hydrogen
3|Which blood type can be given to almost anyone?|O negative|AB positive|A positive|B negative
3|What unit measures electrical resistance?|Ohm|Volt|Ampere|Watt`,
animals: `
1|Fastest land animal?|Cheetah|Lion|Horse|Greyhound
1|How many legs does a spider have?|8|6|10|12
1|Largest animal that ever lived?|Blue whale|Elephant|T. rex|Giraffe
1|Tallest animal?|Giraffe|Elephant|Camel|Ostrich
1|Which animal is called the king of the jungle?|Lion|Tiger|Elephant|Gorilla
1|Which bird cannot fly?|Penguin|Eagle|Parrot|Owl
1|How many legs does an insect have?|6|8|4|10
1|What do pandas mostly eat?|Bamboo|Fish|Grass|Honey
1|Which animal has a trunk?|Elephant|Rhino|Hippo|Camel
1|Which animal carries its home on its back?|Snail|Frog|Lizard|Mouse
1|Largest bird in the world?|Ostrich|Eagle|Emu|Swan
1|Which animal gives us wool?|Sheep|Cow|Horse|Pig
1|What does a caterpillar turn into?|Butterfly|Bee|Spider|Beetle
1|Which animal is black and white with stripes?|Zebra|Panda|Tiger|Skunk
1|Which insect makes honey?|Bee|Ant|Wasp|Fly
2|Largest land animal?|African elephant|White rhino|Hippo|Giraffe
2|How many hearts does an octopus have?|3|1|2|8
2|How many arms does an octopus have?|8|6|10|12
2|Fastest bird when it dives?|Peregrine falcon|Golden eagle|Swift|Albatross
2|Which mammal can truly fly?|Bat|Flying squirrel|Sugar glider|Lemur
2|Smallest bird in the world?|Bee hummingbird|Wren|Sparrow|Finch
2|What colour is a polar bear's skin under its fur?|Black|White|Pink|Grey
2|Which mammal lays eggs?|Platypus|Kangaroo|Koala|Hedgehog
2|Where do penguins live in the wild?|Southern Hemisphere|The Arctic|Canada|Siberia
2|Largest of the big cats?|Tiger|Lion|Jaguar|Leopard
2|What is a group of lions called?|Pride|Pack|Herd|Flock
2|What do koalas eat?|Eucalyptus leaves|Bamboo|Fruit|Insects
2|Which sea animal calls its friends with its own whistle, like a name?|Dolphin|Shark|Turtle|Seal
2|Which animal sleeps standing up most of the time?|Horse|Dog|Lion|Bear
2|A camel's hump stores mostly...|Fat|Water|Muscle|Bone
2|How many humps does an Arabian camel have?|1|2|3|None
2|Which fish can puff itself up like a ball?|Pufferfish|Clownfish|Tuna|Eel
2|Which animal changes colour to talk and hide?|Chameleon|Gecko|Iguana|Newt
2|Which reptile can lose its tail and grow it back?|Lizard|Crocodile|Turtle|Snake
2|What is a female horse called?|Mare|Ewe|Cow|Doe
2|Which bird is famous for copying human speech?|Parrot|Owl|Pigeon|Stork
2|Dolphins are...|Mammals|Fish|Reptiles|Amphibians
2|Only one kind of mosquito bites people. Which?|Females|Males|Young ones|Old ones
3|What colour is an octopus's blood?|Blue|Red|Green|Clear
3|Which animal has fingerprints very like ours?|Koala|Cat|Raccoon|Otter
3|What shape are a wombat's droppings?|Cubes|Balls|Rings|Stars
3|Largest living lizard?|Komodo dragon|Green iguana|Gila monster|Nile monitor
3|Largest fish in the world?|Whale shark|Great white shark|Manta ray|Tuna
3|Closest living relatives of the elephant include the manatee and the...|Hyrax|Rhino|Tapir|Hippo
3|How many stomach chambers does a cow have?|4|1|2|6
3|Which bird can fly backwards?|Hummingbird|Swallow|Kingfisher|Eagle
3|What do you call a scientist who studies insects?|Entomologist|Ornithologist|Herpetologist|Ichthyologist
3|What do you call a scientist who studies birds?|Ornithologist|Entomologist|Geologist|Zoologist
3|Which sea creature has no brain, heart or bones?|Jellyfish|Octopus|Squid|Seahorse
3|In which animal does the father carry the babies in a pouch?|Seahorse|Kangaroo|Penguin|Koala
3|What makes flamingos pink?|Their food|The sun|Their age|Cold water`,
history: `
1|Who was the first president of the United States?|George Washington|Abraham Lincoln|Thomas Jefferson|John Adams
1|In which country are the pyramids of Giza?|Egypt|Mexico|Sudan|Iraq
1|Which ship sank in 1912 after hitting an iceberg?|Titanic|Lusitania|Britannic|Bismarck
1|What were kings of ancient Egypt called?|Pharaohs|Caesars|Sultans|Shahs
1|Which wall was built to protect China?|The Great Wall|Hadrian's Wall|Berlin Wall|Wall of Troy
1|Which people had gladiators?|Romans|Vikings|Aztecs|Persians
1|Which sea raiders came from Scandinavia?|Vikings|Romans|Mongols|Moors
1|How many world wars were there in the 20th century?|2|1|3|4
2|Which wall came down in 1989?|Berlin Wall|Hadrian's Wall|Great Wall|Western Wall
2|Who led the Mongols and built a huge empire?|Genghis Khan|Attila|Tamerlane|Kublai
2|Which queen ruled Egypt and knew Julius Caesar?|Cleopatra|Nefertiti|Hatshepsut|Zenobia
2|Which volcano buried Pompeii?|Vesuvius|Etna|Stromboli|Santorini
2|Who sailed to the Americas in 1492?|Christopher Columbus|Vasco da Gama|Ferdinand Magellan|James Cook
2|Which country started the Industrial Revolution?|Britain|France|Germany|United States
2|Who was the British prime minister for most of World War II?|Winston Churchill|Neville Chamberlain|Clement Attlee|Margaret Thatcher
2|Which French leader lost at Waterloo?|Napoleon|Louis XIV|Charles de Gaulle|Robespierre
2|Who freed the slaves in the US with a proclamation?|Abraham Lincoln|George Washington|Ulysses Grant|Theodore Roosevelt
2|Who led India's peaceful struggle for independence?|Gandhi|Nehru|Tagore|Bose
2|Who became South Africa's first Black president in 1994?|Nelson Mandela|Desmond Tutu|Thabo Mbeki|Steve Biko
2|Which ancient wonder stood in Alexandria?|Lighthouse|Hanging Gardens|Colossus|Temple of Artemis
2|Which ancient wonder still stands?|Great Pyramid|Colossus of Rhodes|Hanging Gardens|Lighthouse of Alexandria
2|Which trade route linked China with the Mediterranean?|Silk Road|Spice Way|Amber Road|Salt Road
2|Who printed Europe's first big book with movable type?|Gutenberg|Da Vinci|Galileo|Luther
2|What writing did ancient Egyptians use?|Hieroglyphs|Cuneiform|Runes|Alphabet
2|Which general crossed the Alps with elephants?|Hannibal|Caesar|Alexander|Scipio
2|Who conquered an empire from Greece to India before he was 33?|Alexander the Great|Julius Caesar|Darius|Hannibal
3|Which city did the Ottomans take in 1453?|Constantinople|Vienna|Cairo|Damascus
3|Which code did the Rosetta Stone help to read?|Hieroglyphs|Cuneiform|Linear B|Runes
3|Which people wrote in cuneiform first?|Sumerians|Egyptians|Greeks|Phoenicians
3|Which law code said "an eye for an eye"?|Hammurabi's|Justinian's|Napoleon's|Solon's
3|Which empire built Machu Picchu?|Inca|Aztec|Maya|Olmec
3|Tenochtitlan was the capital of which people?|Aztecs|Incas|Mayas|Toltecs
3|Which English document of 1215 limited the king's power?|Magna Carta|Bill of Rights|Domesday Book|Act of Union
3|Which plague killed about a third of Europe in the 1300s?|Black Death|Spanish flu|Cholera|Smallpox
3|Which disease was declared wiped out in 1980?|Smallpox|Polio|Measles|Malaria
3|Who was the first woman to win a Nobel Prize?|Marie Curie|Rosalind Franklin|Mother Teresa|Ada Lovelace
3|Who is often called the first computer programmer?|Ada Lovelace|Alan Turing|Charles Babbage|Grace Hopper
3|Which city hosted the first modern Olympics in 1896?|Athens|Paris|London|Rome
3|Whose expedition was the first to sail around the world?|Magellan|Drake|Cook|Columbus
3|Who first reached the South Pole, in 1911?|Roald Amundsen|Robert Scott|Ernest Shackleton|Robert Peary
3|Which conference founded the United Nations in 1945?|San Francisco|Yalta|Geneva|Paris
3|Which US president resigned in 1974?|Richard Nixon|Lyndon Johnson|Gerald Ford|Jimmy Carter`,
sport: `
1|How many players does a football team have on the pitch?|11|10|9|12
1|How many rings are on the Olympic flag?|5|4|6|7
1|Which sport uses a racket and a shuttlecock?|Badminton|Tennis|Squash|Table tennis
1|What colour card sends a footballer off?|Red|Yellow|Green|Blue
1|In which sport do you score a slam dunk?|Basketball|Volleyball|Handball|Rugby
1|How often are the Summer Olympics held?|Every 4 years|Every 2 years|Every year|Every 5 years
1|Which sport is played on ice with a puck?|Ice hockey|Curling|Figure skating|Bandy
1|How long is a football match without extra time?|90 minutes|80 minutes|60 minutes|100 minutes
1|What do you call three goals by one player in a match?|Hat-trick|Triple|Treble shot|Trio
1|In which sport do you use a bow?|Archery|Fencing|Golf|Javelin
1|What medal goes to second place?|Silver|Gold|Bronze|Platinum
2|How many players does a basketball team have on court?|5|6|7|4
2|How many players does a volleyball team have on court?|6|5|7|8
2|How long is a marathon?|42.195 km|40 km|45 km|50.5 km
2|How many points is a try worth in rugby union?|5|4|6|3
2|How many holes in a full round of golf?|18|9|12|20
2|In tennis, what does "love" mean?|Zero|Fifteen|Deuce|Match point
2|What comes after 30 in a tennis game?|40|45|50|35
2|Which country won the first football World Cup in 1930?|Uruguay|Argentina|Brazil|Italy
2|Which country won the 2022 football World Cup?|Argentina|France|Croatia|Morocco
2|Which country hosted the 2022 football World Cup?|Qatar|Russia|Brazil|Saudi Arabia
2|Which African team reached the semi-finals of the 2022 World Cup?|Morocco|Senegal|Ghana|Cameroon
2|Which team beat Argentina in the group stage of the 2022 World Cup?|Saudi Arabia|Mexico|Poland|Australia
2|Which boxer said he would "float like a butterfly, sting like a bee"?|Muhammad Ali|Mike Tyson|Joe Frazier|George Foreman
2|Which tennis Grand Slam is played on clay?|French Open|Wimbledon|US Open|Australian Open
2|Which tennis Grand Slam is played on grass?|Wimbledon|French Open|US Open|Australian Open
2|What is a perfect score in one game of ten-pin bowling?|300|200|100|250
2|In which sport would you perform a butterfly stroke?|Swimming|Rowing|Gymnastics|Fencing
2|Which martial art comes from Korea?|Taekwondo|Judo|Karate|Kung fu
2|Which sport did Michael Jordan make famous?|Basketball|Baseball|Boxing|Golf
2|How many bases are there on a baseball field, home plate included?|4|3|5|6
2|Which race is the most famous cycling race in the world?|Tour de France|Giro d'Italia|Vuelta|Paris-Roubaix
2|What does a chequered flag mean in motor racing?|The race is over|Danger ahead|Start|Pit stop
3|How long is an Olympic swimming pool?|50 m|25 m|100 m|75 m
3|How many players are in a rugby union team?|15|13|11|14
3|How many players does each side field in cricket?|11|9|10|12
3|How many events are in a decathlon?|10|5|7|12
3|How many events are in a heptathlon?|7|5|10|8
3|In which city were the 2008 Summer Olympics?|Beijing|Athens|London|Sydney
3|In which city were the 2012 Summer Olympics?|London|Beijing|Rio de Janeiro|Paris
3|In which city were the 2016 Summer Olympics?|Rio de Janeiro|London|Tokyo|Beijing
3|In which city were the 2000 Summer Olympics?|Sydney|Atlanta|Athens|Seoul
3|Who holds the 100 m world record of 9.58 seconds?|Usain Bolt|Tyson Gay|Yohan Blake|Carl Lewis
3|What was stolen in 1966 and found by a dog called Pickles?|The World Cup|Olympic torch|Wimbledon trophy|The Ashes urn
3|How high is a basketball hoop?|3.05 m|2.80 m|3.50 m|2.44 m
3|What is the name of the trophy for the best men's footballer given by France Football?|Ballon d'Or|Golden Boot|Golden Glove|Puskas Award`,
screen: `
1|What kind of fish is Nemo?|Clownfish|Goldfish|Tuna|Pufferfish
1|In "Toy Story", what is the cowboy's name?|Woody|Buzz|Andy|Rex
1|In "The Lion King", who is Simba's father?|Mufasa|Scar|Zazu|Pumbaa
1|What colour is Shrek?|Green|Blue|Yellow|Purple
1|What does Spider-Man shoot from his wrists?|Webs|Lasers|Ice|Fire
1|Which snowman likes warm hugs?|Olaf|Sven|Frosty|Kristoff
1|What is the name of Harry Potter's owl?|Hedwig|Errol|Scabbers|Fawkes
1|Which superhero is also Bruce Wayne?|Batman|Superman|Iron Man|Flash
1|Which superhero is also Clark Kent?|Superman|Batman|Thor|Aquaman
1|Which superhero is also Tony Stark?|Iron Man|Hulk|Ant-Man|Captain America
1|SpongeBob lives in a...|Pineapple|Coconut|Shell|Rock
1|What is the name of SpongeBob's best friend?|Patrick|Squidward|Gary|Sandy
1|Who lives with Jerry the mouse and always chases him?|Tom|Spike|Butch|Garfield
1|What do the Minions love to eat?|Bananas|Apples|Cheese|Cookies
2|In "Ratatouille", what kind of animal is Remy?|Rat|Mouse|Hamster|Squirrel
2|Which film has a big blue people called the Na'vi?|Avatar|Star Trek|Dune|Aliens
2|What is the name of Thor's hammer?|Mjolnir|Gungnir|Excalibur|Stormbreaker
2|In "Star Wars", who is Luke Skywalker's father?|Darth Vader|Obi-Wan Kenobi|Han Solo|Yoda
2|In "The Matrix", which pill does Neo take?|Red|Blue|Green|White
2|What is the name of the kingdom in "Frozen"?|Arendelle|Corona|Agrabah|Genovia
2|Aladdin's story is set in which city?|Agrabah|Arendelle|Baghdad|Atlantis
2|What is the name of the hobbit who carries the ring to Mordor?|Frodo|Bilbo|Sam|Pippin
2|Which school does Harry Potter go to?|Hogwarts|Beauxbatons|Durmstrang|Xavier's School
2|In "Inside Out", which feeling is yellow?|Joy|Sadness|Anger|Fear
2|In "Inside Out", which feeling is red?|Anger|Joy|Fear|Disgust
2|In "Finding Nemo", which fish forgets everything?|Dory|Marlin|Gill|Bruce
2|In "Up", what lifts the house?|Balloons|A plane|A storm|Birds
2|What is the name of the robot in "WALL-E" that he falls for?|EVE|AUTO|M-O|GERTY
2|Which actor plays Jack Sparrow?|Johnny Depp|Orlando Bloom|Brad Pitt|Tom Cruise
2|Which actor plays Iron Man in the Marvel films?|Robert Downey Jr.|Chris Evans|Chris Hemsworth|Mark Ruffalo
2|Which film features a DeLorean that travels in time?|Back to the Future|The Terminator|Tron|Looper
2|How many Infinity Stones are there?|6|5|7|8
2|Which film studio's logo is a jumping desk lamp?|Pixar|DreamWorks|Warner Bros.|Illumination
2|Which film studio's logo is a boy fishing from the moon?|DreamWorks|Pixar|Universal|Paramount
2|Which film studio's logo is a roaring lion?|MGM|Columbia|Universal|Paramount
2|In "The Simpsons", what is the baby's name?|Maggie|Lisa|Marge|Patty
2|What are the awards of the American film academy called?|Oscars|Emmys|Grammys|Tonys
2|Which awards are for television?|Emmys|Oscars|Tonys|Grammys
3|Which was the first full-length Disney animated film?|Snow White|Pinocchio|Bambi|Dumbo
3|Which was the first film made fully with computer animation?|Toy Story|Shrek|Antz|A Bug's Life
3|In "Inception", what does Cobb spin to check if he is dreaming?|A top|A coin|A ring|A die
3|In "Interstellar", which object do they travel through near Saturn?|A wormhole|A comet|A star gate|A nebula
3|What is the name of the volleyball in "Cast Away"?|Wilson|Spalding|Chuck|Kelvin
3|Which animated film won the first Oscar for Best Animated Feature?|Shrek|Monsters, Inc.|Ice Age|Spirited Away
3|Which Japanese studio made "Spirited Away"?|Studio Ghibli|Toei|Madhouse|Sunrise
3|Which fictional metal is Captain America's shield made of?|Vibranium|Adamantium|Unobtanium|Kryptonite
3|What weakens Superman?|Kryptonite|Silver|Vibranium|Water`,
arts: `
1|Who painted the Mona Lisa?|Leonardo da Vinci|Michelangelo|Picasso|Van Gogh
1|How many strings on a standard guitar?|6|4|5|7
1|How many keys on a full piano?|88|76|92|100
1|How many strings does a violin have?|4|5|6|3
1|Mixing blue and yellow gives...|Green|Purple|Orange|Brown
1|Mixing red and yellow gives...|Orange|Purple|Green|Pink
1|Mixing red and blue gives...|Purple|Green|Orange|Brown
1|What do you call the person who leads an orchestra?|Conductor|Composer|Director|Soloist
1|What is the art of folding paper called?|Origami|Ikebana|Calligraphy|Mosaic
1|Who was called the King of Pop?|Michael Jackson|Elvis Presley|Prince|Stevie Wonder
2|Which artist cut off part of his own ear?|Vincent van Gogh|Pablo Picasso|Claude Monet|Paul Cezanne
2|Who painted the ceiling of the Sistine Chapel?|Michelangelo|Raphael|Leonardo da Vinci|Botticelli
2|In which museum is the Mona Lisa?|Louvre|Prado|Uffizi|British Museum
2|Which composer kept writing music after going deaf?|Beethoven|Mozart|Bach|Chopin
2|Which composer was performing across Europe at the age of six?|Mozart|Beethoven|Wagner|Verdi
2|Who was called the King of Rock and Roll?|Elvis Presley|Chuck Berry|Little Richard|Buddy Holly
2|Which band came from Liverpool: John, Paul, George and Ringo?|The Beatles|Queen|The Rolling Stones|Oasis
2|Who was the lead singer of Queen?|Freddie Mercury|Brian May|David Bowie|Roger Taylor
2|Which Shakespeare play has the line "To be, or not to be"?|Hamlet|Macbeth|Othello|King Lear
2|Which Shakespeare lovers come from feuding families?|Romeo and Juliet|Antony and Cleopatra|Troilus and Cressida|Othello and Desdemona
2|What do you call a picture made of small coloured tiles?|Mosaic|Fresco|Collage|Etching
2|What is painting on wet plaster called?|Fresco|Mosaic|Sketch|Collage
2|How many lines are in a haiku?|3|4|5|14
2|How many lines are in a sonnet?|14|12|10|16
2|How many lines are on a music staff?|5|4|6|7
2|What does "piano" tell a musician to do?|Play softly|Play loudly|Play fast|Stop
2|What does "forte" tell a musician to do?|Play loudly|Play softly|Slow down|Repeat
2|Which detective lives at 221B Baker Street?|Sherlock Holmes|Hercule Poirot|Miss Marple|Father Brown
2|Which boy never grows up and lives in Neverland?|Peter Pan|Oliver Twist|Tom Sawyer|Pinocchio
2|Whose nose grows when he lies?|Pinocchio|Peter Pan|Aladdin|Gulliver
2|Which K-pop group sang "Dynamite"?|BTS|EXO|Big Bang|Stray Kids
2|Which art movement is Salvador Dali famous for?|Surrealism|Cubism|Impressionism|Pop art
2|Which art movement did Picasso help start?|Cubism|Surrealism|Impressionism|Baroque
2|Which art movement did Monet help start?|Impressionism|Cubism|Pop art|Gothic
3|Who wrote the music of "The Four Seasons"?|Vivaldi|Bach|Handel|Haydn
3|Who wrote the ballet "Swan Lake"?|Tchaikovsky|Stravinsky|Prokofiev|Debussy
3|Who wrote the opera "The Magic Flute"?|Mozart|Verdi|Rossini|Puccini
3|Which tempo word means very fast?|Presto|Adagio|Largo|Andante
3|Which tempo word means slow?|Adagio|Presto|Allegro|Vivace
3|Which soup cans did Andy Warhol paint?|Campbell's|Heinz|Knorr|Progresso
3|In which city is the Prado museum?|Madrid|Barcelona|Paris|Lisbon
3|In which city is the Uffizi gallery?|Florence|Rome|Venice|Milan
3|In which city is the Hermitage museum?|Saint Petersburg|Moscow|Vienna|Prague
3|Who designed the Sagrada Familia in Barcelona?|Antoni Gaudi|Le Corbusier|Zaha Hadid|Gustave Eiffel
3|Which Iraqi-born architect was the first woman to win the Pritzker Prize?|Zaha Hadid|Farshid Moussavi|Kazuyo Sejima|Jeanne Gang`,
food: `
1|What is the main ingredient of hummus?|Chickpeas|Lentils|Potatoes|Beans
1|Which fruit is dried to make a raisin?|Grape|Plum|Fig|Date
1|Which fruit is dried to make a prune?|Plum|Grape|Apricot|Fig
1|What is cheese made from?|Milk|Eggs|Flour|Rice
1|What is chocolate made from?|Cocoa beans|Coffee beans|Peanuts|Dates
1|Which vegetable makes you cry when you cut it?|Onion|Carrot|Potato|Cucumber
1|Which fruit wears its seeds on the outside?|Strawberry|Apple|Orange|Melon
1|What do you call a pizza folded in half?|Calzone|Focaccia|Bruschetta|Panini
1|French fries are made from...|Potatoes|Carrots|Corn|Bread
1|What is the main ingredient of guacamole?|Avocado|Tomato|Cucumber|Green pepper
1|Popcorn is made from...|Corn|Rice|Wheat|Oats
1|Which drink is made from roasted beans?|Coffee|Tea|Lemonade|Milk
2|What is tofu made from?|Soybeans|Rice|Milk|Wheat
2|What is tahini made from?|Sesame seeds|Peanuts|Chickpeas|Almonds
2|What is couscous made from?|Wheat|Rice|Corn|Potatoes
2|What is falafel usually made from?|Chickpeas or broad beans|Lamb|Potatoes|Cheese
2|Most expensive spice by weight?|Saffron|Vanilla|Cardamom|Cinnamon
2|Which nut is used to make marzipan?|Almond|Walnut|Cashew|Pistachio
2|Which herb is used in classic pesto?|Basil|Mint|Parsley|Dill
2|Which spice comes from the bark of a tree?|Cinnamon|Pepper|Ginger|Cumin
2|Which spice gives curry its yellow colour?|Turmeric|Paprika|Clove|Nutmeg
2|What does "al dente" mean for pasta?|Firm to the bite|Very soft|With cheese|Served cold
2|Which food never spoils if it is kept sealed?|Honey|Milk|Bread|Jam
2|Which fruit is known as the king of fruits and smells very strong?|Durian|Mango|Papaya|Jackfruit
2|What is sushi rice seasoned with?|Rice vinegar|Soy sauce|Lemon|Sesame oil
2|What green paste is served with sushi?|Wasabi|Pesto|Guacamole|Matcha
2|Which country drinks the most famous matcha tea?|Japan|India|Brazil|Kenya
2|What gives bread its rise?|Yeast|Salt|Sugar|Oil
2|What is the hot Tunisian chilli paste called?|Harissa|Chermoula|Sumac|Dukkah
2|What is ghee?|Clarified butter|Yoghurt|Sour cream|Goat cheese
2|Which vitamin are oranges famous for?|Vitamin C|Vitamin D|Vitamin K|Vitamin B12
2|Which vegetable was first grown orange in the Netherlands, people say?|Carrot|Pumpkin|Pepper|Beetroot
2|Which cooking method uses hot steam?|Steaming|Grilling|Frying|Roasting
2|What is a baby cucumber in vinegar called?|Gherkin|Caper|Olive|Zucchini
3|What unit measures how hot a chilli is?|Scoville|Richter|Mohs|Kelvin
3|What makes chillies hot?|Capsaicin|Caffeine|Menthol|Citric acid
3|Peanuts are really a kind of...|Bean family plant|Tree nut|Root|Grain
3|Botanically, which of these is a berry?|Banana|Strawberry|Raspberry|Cherry
3|Which nut grows on the outside of a fruit called an apple?|Cashew|Almond|Walnut|Hazelnut
3|Vanilla comes from which kind of flower?|Orchid|Rose|Jasmine|Lily
3|Which fish is used to make traditional caviar?|Sturgeon|Salmon|Tuna|Cod
3|What is the fifth basic taste, after sweet, sour, salty and bitter?|Umami|Spicy|Minty|Smoky
3|Which cheese is traditional in Greek salad?|Feta|Halloumi|Ricotta|Brie
3|Which sauce is made of egg yolk, butter and lemon?|Hollandaise|Bechamel|Pesto|Tzatziki`,
arabia: `
1|What is the giant tower in Dubai, 828 m tall, called?|Burj Khalifa|Burj Al Arab|Kingdom Tower|Emirates Towers
1|Towards which building do Muslims pray?|The Kaaba|Al-Aqsa|The Blue Mosque|Hagia Sophia
1|How many pillars does Islam have?|5|4|6|7
1|In which month do Muslims fast?|Ramadan|Shawwal|Rajab|Muharram
1|What is the meal before the fast begins at dawn called?|Suhoor|Iftar|Futoor|Ghada
1|What is the meal that breaks the fast called?|Iftar|Suhoor|Kabsa|Majlis
1|How many letters are in the Arabic alphabet?|28|26|30|24
1|In which direction is Arabic written?|Right to left|Left to right|Top to bottom|Bottom to top
1|What is the ship of the desert?|Camel|Horse|Donkey|Falcon
1|Which fruit grows on palm trees all over Arabia?|Dates|Olives|Apples|Grapes
1|Which sea lies along Jeddah?|Red Sea|Arabian Gulf|Mediterranean|Dead Sea
2|How many surahs are in the Quran?|114|99|120|110
2|Longest surah in the Quran?|Al-Baqarah|Yasin|Al-Imran|An-Nisa
2|Shortest surah in the Quran?|Al-Kawthar|Al-Ikhlas|Al-Nas|Al-Asr
2|First month of the Hijri year?|Muharram|Ramadan|Rajab|Safar
2|In which month is the Hajj?|Dhul-Hijjah|Ramadan|Shawwal|Muharram
2|Which holiday comes right after Ramadan?|Eid al-Fitr|Eid al-Adha|National Day|Founding Day
2|How many times do pilgrims walk around the Kaaba in one tawaf?|7|5|3|9
2|What is the well beside the Kaaba called?|Zamzam|Rumah|Badr|Hira
2|On which date is Saudi National Day?|23 September|22 February|2 December|18 December
2|On which date is Saudi Founding Day?|22 February|23 September|11 March|1 June
2|Who founded the Kingdom of Saudi Arabia in 1932?|King Abdulaziz|King Faisal|King Saud|King Khalid
2|What is Saudi Arabia's plan for the future called?|Vision 2030|Plan 2040|Future 2025|Project 100
2|Which Saudi site was its first on the UNESCO World Heritage list?|Hegra (Mada'in Salih)|Diriyah|Historic Jeddah|Al-Ahsa
2|What is the huge sand desert in the south of Arabia called?|Rub' al Khali|An Nafud|Sinai|Negev
2|Which currency is used in Saudi Arabia?|Riyal|Dinar|Dirham|Pound
2|Which currency is used in the UAE?|Dirham|Riyal|Dinar|Pound
2|How many emirates are in the UAE?|7|5|6|8
2|Which ancient rose-red city is in Jordan?|Petra|Palmyra|Hegra|Babylon
2|Which Gulf country is an island?|Bahrain|Qatar|Kuwait|Oman
2|What is the long white robe worn by Saudi men called?|Thobe|Bisht|Ghutra|Agal
2|What is the black cord on top of the ghutra called?|Agal|Bisht|Shemagh|Taqiyah
2|What is the cloak worn over the thobe at big occasions?|Bisht|Agal|Ghutra|Izar
2|Which spice flavours pale Saudi coffee?|Cardamom|Cumin|Paprika|Sumac
2|Which rice dish is Saudi Arabia's most famous?|Kabsa|Koshari|Paella|Biryani
2|Which Saudi football club is nicknamed "Al-Za'eem" and wears blue?|Al-Hilal|Al-Nassr|Al-Ittihad|Al-Ahli
2|Which Saudi football club wears yellow and black stripes?|Al-Ittihad|Al-Hilal|Al-Shabab|Al-Ahli
2|Which Saudi club did Cristiano Ronaldo join around New Year 2023?|Al-Nassr|Al-Hilal|Al-Ittihad|Al-Ahli
2|Which bird is used for hunting in Arabia?|Falcon|Eagle|Owl|Hawk moth
3|In which cave did the first revelation of the Quran come?|Hira|Thawr|Uhud|Arafat
3|To which city did the Prophet Muhammad move in the Hijra?|Madinah|Taif|Jerusalem|Damascus
3|Which year of the Common Era does the Hijri calendar count from?|622|570|632|610
3|Who was the first caliph?|Abu Bakr|Umar|Uthman|Ali
3|Highest mountains of Saudi Arabia are in which region?|Asir|Najran|Al-Jouf|Qassim
3|Which Saudi city is known for its roses?|Taif|Tabuk|Hail|Jubail
3|Who was the first Saudi, and first Arab, in space?|Prince Sultan bin Salman|Muhammed Faris|Hazza Al Mansoori|Ali Alqarni
3|Who was the first Saudi woman in space?|Rayyanah Barnawi|Nora Al Matrooshi|Haifaa al-Mansour|Raha Moharrak
3|Who directed "Wadjda", the first feature shot entirely in Saudi Arabia?|Haifaa al-Mansour|Nadine Labaki|Annemarie Jacir|Kaouther Ben Hania
3|In which year was oil found in commercial amounts in Saudi Arabia?|1938|1932|1945|1951
3|In which city was the first Saudi capital, Diriyah, built next to?|Riyadh|Jeddah|Buraydah|Hail
3|Which scholar gave algebra its name with his book "Al-Jabr"?|Al-Khwarizmi|Ibn Sina|Al-Biruni|Ibn al-Haytham
3|Which scholar wrote "The Canon of Medicine"?|Ibn Sina|Al-Razi|Al-Khwarizmi|Ibn Rushd
3|Which scholar is called the father of optics?|Ibn al-Haytham|Ibn Sina|Al-Kindi|Al-Farabi
3|Which traveller from Tangier journeyed for almost 30 years in the 1300s?|Ibn Battuta|Ibn Khaldun|Ibn Jubayr|Al-Idrisi
3|Who wrote the "Muqaddimah"?|Ibn Khaldun|Ibn Battuta|Al-Ghazali|Al-Mutanabbi
3|Which Egyptian novelist won the Nobel Prize in 1988?|Naguib Mahfouz|Taha Hussein|Tawfiq al-Hakim|Yusuf Idris
3|Which singer was called the Star of the East?|Umm Kulthum|Fairuz|Warda|Asmahan
3|Which singer is Lebanon's most loved voice, known for "Nassam Alayna El Hawa"?|Fairuz|Umm Kulthum|Sabah|Majida El Roumi`,
brain: `
1|How many days in a leap year?|366|365|364|360
1|How many sides does a hexagon have?|6|5|7|8
1|How many minutes in two hours?|120|100|60|200
1|How many zeros are in one million?|6|5|7|9
1|How many sides does a triangle have?|3|4|5|6
1|Which month has 28 days in most years?|February|April|June|November
1|How many hours are in a day?|24|12|48|20
1|How many seconds are in a minute?|60|100|30|90
1|How many corners does a cube have?|8|6|12|4
1|How many is a dozen?|12|10|20|6
2|How many faces does a cube have?|6|8|12|4
2|How many edges does a cube have?|12|8|6|10
2|How many degrees in a right angle?|90|45|180|60
2|How many degrees do the angles of a triangle add up to?|180|360|90|270
2|What has hands but cannot clap?|A clock|A glove|A tree|A book
2|What gets wetter the more it dries?|A towel|A sponge|Rain|Soap
2|What has keys but cannot open a door?|A piano|A lock|A car|A map
2|The more you take, the more you leave behind. What are they?|Footsteps|Photos|Coins|Breaths
2|What goes up but never comes down?|Your age|A ball|A kite|A lift
2|What has a neck but no head?|A bottle|A giraffe|A coin|A shoe
2|What has one eye but cannot see?|A needle|A storm lamp|A potato|A mask
2|What is full of holes but still holds water?|A sponge|A net|A cup|A sieve
2|What has cities but no houses, and rivers but no water?|A map|A desert|A dream|A planet
2|What belongs to you but others use it more?|Your name|Your phone|Your shoes|Your bed
2|What can you catch but not throw?|A cold|A ball|A fish|A bus
2|What breaks as soon as you say its name?|Silence|Glass|A promise|Ice
2|If yesterday was Monday, what is tomorrow?|Wednesday|Tuesday|Thursday|Friday
2|If tomorrow is Sunday, what was yesterday?|Friday|Saturday|Thursday|Monday
2|You overtake the person in second place. What place are you in?|Second|First|Third|Fourth
2|Which is heavier: a kilo of iron or a kilo of feathers?|The same|Iron|Feathers|It depends on the size
2|Some months have 31 days. How many have 28?|All 12|1|2|None
2|A farmer has 17 sheep. All but 9 run away. How many are left?|9|8|17|0
2|How many times can you take 5 away from 25? Only...|Once|5 times|4 times|25 times
2|What is half of a half?|A quarter|A third|One|An eighth
3|Which is the only even prime number?|2|4|6|1
3|What is the next prime after 13?|17|15|19|16
3|What is a polygon with ten sides called?|Decagon|Octagon|Nonagon|Dodecagon
3|What is the square root of 144?|12|14|11|16
3|What is 2 to the power of 10?|1024|512|2048|1000
3|Pi starts with 3.14 and then...|159|195|519|951
3|What is a word that reads the same backwards called?|Palindrome|Anagram|Acronym|Synonym
3|A bat and a ball cost 1.10. The bat costs 1 more than the ball. What does the ball cost?|0.05|0.10|0.15|0.01
3|5 machines make 5 toys in 5 minutes. How long do 100 machines need for 100 toys?|5 minutes|100 minutes|20 minutes|1 minute
3|A lily patch doubles every day and fills the lake on day 48. When was it half full?|Day 47|Day 24|Day 46|Day 12
3|How many squares are on a chessboard, counting only the small ones?|64|100|32|81`
};

/* ---------------------------------------------------------------- countries
   code|name|capital|continent|area in thousand km2. Best known first. No
   capital where it is disputed, shared or being moved; no continent where
   the country lies on two. */
const LAND = `
FR|France|Paris|Europe|551
IT|Italy|Rome|Europe|301
ES|Spain|Madrid|Europe|506
DE|Germany|Berlin|Europe|357
GB|United Kingdom|London|Europe|244
US|United States|Washington, D.C.|North America|9500
CA|Canada|Ottawa|North America|9985
BR|Brazil|Brasilia|South America|8516
AR|Argentina|Buenos Aires|South America|2780
MX|Mexico|Mexico City|North America|1964
CN|China|Beijing|Asia|9597
JP|Japan|Tokyo|Asia|378
IN|India|New Delhi|Asia|3287
KR|South Korea|Seoul|Asia|100
SA|Saudi Arabia|Riyadh|Asia|2150
AE|United Arab Emirates|Abu Dhabi|Asia|84
KW|Kuwait|Kuwait City|Asia|17.8
QA|Qatar|Doha|Asia|11.6
BH|Bahrain|Manama|Asia|0.8
OM|Oman|Muscat|Asia|310
YE|Yemen|Sanaa|Asia|528
JO|Jordan|Amman|Asia|89
LB|Lebanon|Beirut|Asia|10.5
SY|Syria|Damascus|Asia|185
IQ|Iraq|Baghdad|Asia|438
EG|Egypt|Cairo||1002
MA|Morocco|Rabat|Africa|447
TN|Tunisia|Tunis|Africa|164
DZ|Algeria|Algiers|Africa|2382
SD|Sudan|Khartoum|Africa|1861
TR|Turkey|Ankara||784
RU|Russia|Moscow||17098
AU|Australia|Canberra|Oceania|7692
NZ|New Zealand|Wellington|Oceania|268
ZA|South Africa||Africa|1221
GR|Greece|Athens|Europe|132
PT|Portugal|Lisbon|Europe|92
NL|Netherlands|Amsterdam|Europe|42
CH|Switzerland|Bern|Europe|41
SE|Sweden|Stockholm|Europe|450
PK|Pakistan|Islamabad|Asia|881
ID|Indonesia|||1905
TH|Thailand|Bangkok|Asia|513
PH|Philippines|Manila|Asia|300
PS|Palestine||Asia|
BE|Belgium|Brussels|Europe|30.5
AT|Austria|Vienna|Europe|84
PL|Poland|Warsaw|Europe|313
NO|Norway|Oslo|Europe|385
DK|Denmark|Copenhagen|Europe|43
FI|Finland|Helsinki|Europe|338
IE|Ireland|Dublin|Europe|70
IS|Iceland|Reykjavik|Europe|103
UA|Ukraine|Kyiv|Europe|604
CZ|Czechia|Prague|Europe|79
HU|Hungary|Budapest|Europe|93
RO|Romania|Bucharest|Europe|238
BG|Bulgaria|Sofia|Europe|111
HR|Croatia|Zagreb|Europe|57
RS|Serbia|Belgrade|Europe|
IR|Iran|Tehran|Asia|1648
AF|Afghanistan|Kabul|Asia|653
BD|Bangladesh|Dhaka|Asia|148
LK|Sri Lanka||Asia|66
NP|Nepal|Kathmandu|Asia|147
MY|Malaysia|Kuala Lumpur|Asia|330
SG|Singapore|Singapore|Asia|0.7
VN|Vietnam|Hanoi|Asia|331
KP|North Korea|Pyongyang|Asia|120
MN|Mongolia|Ulaanbaatar|Asia|1564
CO|Colombia|Bogota|South America|1142
PE|Peru|Lima|South America|1285
CL|Chile|Santiago|South America|756
VE|Venezuela|Caracas|South America|912
EC|Ecuador|Quito|South America|
BO|Bolivia||South America|1099
UY|Uruguay|Montevideo|South America|176
PY|Paraguay|Asuncion|South America|407
CU|Cuba|Havana|North America|110
JM|Jamaica|Kingston|North America|11
CR|Costa Rica|San Jose|North America|51
PA|Panama|Panama City|North America|75
NG|Nigeria|Abuja|Africa|924
KE|Kenya|Nairobi|Africa|580
ET|Ethiopia|Addis Ababa|Africa|1104
GH|Ghana|Accra|Africa|239
SN|Senegal|Dakar|Africa|197
LY|Libya|Tripoli|Africa|1760
SO|Somalia|Mogadishu|Africa|638
MR|Mauritania|Nouakchott|Africa|1031
CM|Cameroon|Yaounde|Africa|475
CI|Ivory Coast|Yamoussoukro|Africa|322
UG|Uganda|Kampala|Africa|241
TZ|Tanzania|Dodoma|Africa|947
MG|Madagascar|Antananarivo|Africa|587
CY|Cyprus|Nicosia||9.3
MT|Malta|Valletta|Europe|0.3
MC|Monaco|Monaco|Europe|0.002
GE|Georgia|Tbilisi||70
AM|Armenia|Yerevan||30
AZ|Azerbaijan|Baku||87
KZ|Kazakhstan|Astana||2725
UZ|Uzbekistan|Tashkent|Asia|447
AL|Albania|Tirana|Europe|29
BA|Bosnia and Herzegovina|Sarajevo|Europe|51
SK|Slovakia|Bratislava|Europe|49
SI|Slovenia|Ljubljana|Europe|20
MK|North Macedonia|Skopje|Europe|26
ME|Montenegro|Podgorica|Europe|13.8
MD|Moldova|Chisinau|Europe|34
BY|Belarus|Minsk|Europe|208
LT|Lithuania|Vilnius|Europe|65
LV|Latvia|Riga|Europe|65
EE|Estonia|Tallinn|Europe|45
LU|Luxembourg|Luxembourg|Europe|2.6
LI|Liechtenstein|Vaduz|Europe|0.16
AD|Andorra|Andorra la Vella|Europe|0.47
SM|San Marino|San Marino|Europe|0.06
MM|Myanmar|Naypyidaw|Asia|677
KH|Cambodia|Phnom Penh|Asia|181
LA|Laos|Vientiane|Asia|237
BT|Bhutan|Thimphu|Asia|38
MV|Maldives|Male|Asia|0.3
BN|Brunei|Bandar Seri Begawan|Asia|5.8
TL|Timor-Leste|Dili||15
KG|Kyrgyzstan|Bishkek|Asia|200
TJ|Tajikistan|Dushanbe|Asia|143
TM|Turkmenistan|Ashgabat|Asia|488
GY|Guyana|Georgetown|South America|215
SR|Suriname|Paramaribo|South America|164
GT|Guatemala|Guatemala City|North America|109
HN|Honduras|Tegucigalpa|North America|112
SV|El Salvador|San Salvador|North America|21
NI|Nicaragua|Managua|North America|130
BZ|Belize|Belmopan|North America|23
HT|Haiti|Port-au-Prince|North America|28
DO|Dominican Republic|Santo Domingo|North America|48
BS|Bahamas|Nassau|North America|13.9
BB|Barbados|Bridgetown|North America|0.43
TT|Trinidad and Tobago|Port of Spain|North America|5.1
GD|Grenada|St. George's|North America|0.34
LC|Saint Lucia|Castries|North America|0.62
DM|Dominica|Roseau|North America|0.75
AG|Antigua and Barbuda|St. John's|North America|0.44
KN|Saint Kitts and Nevis|Basseterre|North America|0.26
VC|Saint Vincent and the Grenadines|Kingstown|North America|0.39
FJ|Fiji|Suva|Oceania|18.3
PG|Papua New Guinea|Port Moresby|Oceania|463
WS|Samoa|Apia|Oceania|2.8
TO|Tonga|Nuku'alofa|Oceania|0.75
VU|Vanuatu|Port Vila|Oceania|12.2
SB|Solomon Islands|Honiara|Oceania|28
PW|Palau|Ngerulmud|Oceania|0.46
FM|Micronesia|Palikir|Oceania|0.7
MH|Marshall Islands|Majuro|Oceania|0.18
KI|Kiribati|Tarawa|Oceania|0.81
TV|Tuvalu|Funafuti|Oceania|0.026
RW|Rwanda|Kigali|Africa|26
BI|Burundi|Gitega|Africa|28
CD|DR Congo|Kinshasa|Africa|2345
CG|Republic of the Congo|Brazzaville|Africa|342
AO|Angola|Luanda|Africa|1247
ZM|Zambia|Lusaka|Africa|753
ZW|Zimbabwe|Harare|Africa|391
MZ|Mozambique|Maputo|Africa|802
MW|Malawi|Lilongwe|Africa|118
NA|Namibia|Windhoek|Africa|824
BW|Botswana|Gaborone|Africa|582
LS|Lesotho|Maseru|Africa|30
GA|Gabon|Libreville|Africa|268
TD|Chad|N'Djamena|Africa|1284
NE|Niger|Niamey|Africa|1267
ML|Mali|Bamako|Africa|1240
BF|Burkina Faso|Ouagadougou|Africa|274
CF|Central African Republic|Bangui|Africa|623
SS|South Sudan|Juba|Africa|
ER|Eritrea|Asmara|Africa|
DJ|Djibouti|Djibouti|Africa|23
TG|Togo|Lome|Africa|57
BJ|Benin|Porto-Novo|Africa|115
GN|Guinea|Conakry|Africa|246
GW|Guinea-Bissau|Bissau|Africa|36
SL|Sierra Leone|Freetown|Africa|72
LR|Liberia|Monrovia|Africa|111
GM|Gambia|Banjul|Africa|11
CV|Cape Verde|Praia|Africa|4
KM|Comoros|Moroni|Africa|1.9
MU|Mauritius|Port Louis|Africa|2
SC|Seychelles|Victoria|Africa|0.46
ST|Sao Tome and Principe|Sao Tome|Africa|0.96`;

/* ---------------------------------------------------------------- pairs
   [topic, key, "ask about a", "ask about b" or '', easy rows, medium rows, rows].
   {} is replaced by the fact. Best known first. */
const PAIRS = [
['world', 'cur', 'Which country uses the {}?', 'What money is used in {}?', 6, 18, `
yen=Japan;rouble=Russia;yuan=China;baht=Thailand;won=South Korea;rand=South Africa;real=Brazil;zloty=Poland;ringgit=Malaysia;forint=Hungary;dong=Vietnam;hryvnia=Ukraine;rupiah=Indonesia;naira=Nigeria;cedi=Ghana;birr=Ethiopia;taka=Bangladesh;sol=Peru;tenge=Kazakhstan;lari=Georgia;dram=Armenia;manat=Azerbaijan;kyat=Myanmar;kip=Laos;riel=Cambodia;tugrik=Mongolia;guarani=Paraguay;quetzal=Guatemala;lempira=Honduras;kwacha=Zambia;kwanza=Angola;metical=Mozambique;pula=Botswana;ngultrum=Bhutan;lek=Albania;som=Kyrgyzstan;gourde=Haiti;balboa=Panama;vatu=Vanuatu;pa'anga=Tonga;kina=Papua New Guinea;dalasi=Gambia;leone=Sierra Leone;ariary=Madagascar`],
['world', 'mark', 'In which country is {}?', '', 22, 52, `
the Eiffel Tower=France;the Colosseum=Italy;the Taj Mahal=India;Big Ben=United Kingdom;the Sphinx=Egypt;the Statue of Liberty=United States;the Burj Khalifa=United Arab Emirates;the Kremlin=Russia;the Sydney Opera House=Australia;the Acropolis=Greece;Petra=Jordan;the Great Wall=China;Mount Fuji=Japan;Christ the Redeemer=Brazil;Machu Picchu=Peru;the Sagrada Familia=Spain;Hagia Sophia=Turkey;the Leaning Tower of Pisa=Italy;the Brandenburg Gate=Germany;the Louvre=France;Stonehenge=United Kingdom;Chichen Itza=Mexico;Angkor Wat=Cambodia;the Atomium=Belgium;the Little Mermaid statue=Denmark;the Petronas Towers=Malaysia;Marina Bay Sands=Singapore;the Blue Mosque=Turkey;the Alhambra=Spain;the Charles Bridge=Czechia;Neuschwanstein Castle=Germany;the Matterhorn=Switzerland;the Trevi Fountain=Italy;the Forbidden City=China;Uluru=Australia;Table Mountain=South Africa;the Great Barrier Reef=Australia;the Terracotta Army=China;Buckingham Palace=United Kingdom;Mount Rushmore=United States;Jeita Grotto=Lebanon;Leptis Magna=Libya;Jemaa el-Fnaa square=Morocco;the Museum of the Future=United Arab Emirates;the Kingdom Centre=Saudi Arabia;Wadi Rum=Jordan;the Hassan II Mosque=Morocco;the Abu Simbel temples=Egypt;Borobudur=Indonesia;Mount Kilimanjaro=Tanzania;Easter Island=Chile;the Nazca Lines=Peru;Palmyra=Syria;the Ziggurat of Ur=Iraq;Persepolis=Iran;Pamukkale=Turkey;Ha Long Bay=Vietnam;Bagan=Myanmar;the Registan=Uzbekistan;Sigiriya rock=Sri Lanka;Lalibela's rock churches=Ethiopia;Shibam, the mud skyscraper city=Yemen;the Great Mosque of Djenne=Mali;the Amphitheatre of El Jem=Tunisia;the Salar de Uyuni salt flat=Bolivia;Angel Falls=Venezuela;Plitvice Lakes=Croatia;the Giant's Causeway=United Kingdom;the Cliffs of Moher=Ireland;Bran Castle=Romania;the Wieliczka Salt Mine=Poland;Milford Sound=New Zealand;the Tiger's Nest monastery=Bhutan;the Shwedagon Pagoda=Myanmar;the Batu Caves=Malaysia;Timgad=Algeria;the Pyramids of Meroe=Sudan;Socotra island=Yemen`],
['world', 'hello', '"{}" is a greeting in which language?', 'How do you say hello in {}?', 8, 16, `
Bonjour=French;Hola=Spanish;Ciao=Italian;Marhaba=Arabic;Konnichiwa=Japanese;Namaste=Hindi;Ni hao=Mandarin Chinese;Guten Tag=German;Merhaba=Turkish;Annyeong=Korean;Aloha=Hawaiian;Jambo=Swahili;Privet=Russian;Ola=Portuguese;Shalom=Hebrew;Sawasdee=Thai;Xin chao=Vietnamese;Hej=Swedish;Szia=Hungarian;Czesc=Polish;Yassas=Greek;Terve=Finnish;Dia dhuit=Irish;Mabuhay=Filipino;Selamat pagi=Malay`],
['world', 'city', 'In which country is the city of {}?', '', 18, 46, `
Barcelona=Spain;Milan=Italy;Dubai=United Arab Emirates;Istanbul=Turkey;Mumbai=India;Munich=Germany;Los Angeles=United States;Rio de Janeiro=Brazil;Shanghai=China;Osaka=Japan;Sydney=Australia;Toronto=Canada;Manchester=United Kingdom;Marrakesh=Morocco;Jeddah=Saudi Arabia;Alexandria=Egypt;Geneva=Switzerland;Nice=France;Casablanca=Morocco;Karachi=Pakistan;Porto=Portugal;Saint Petersburg=Russia;Venice=Italy;Seville=Spain;Hamburg=Germany;Kyoto=Japan;Vancouver=Canada;Melbourne=Australia;Cape Town=South Africa;Lagos=Nigeria;Basra=Iraq;Aleppo=Syria;Aqaba=Jordan;Salalah=Oman;Aden=Yemen;Sfax=Tunisia;Oran=Algeria;Benghazi=Libya;Omdurman=Sudan;Izmir=Turkey;Rotterdam=Netherlands;Antwerp=Belgium;Krakow=Poland;Salzburg=Austria;Busan=South Korea;Phuket=Thailand;Lahore=Pakistan;Isfahan=Iran;Mosul=Iraq;Homs=Syria;Sharjah=United Arab Emirates;Mombasa=Kenya;Zanzibar City=Tanzania;Durban=South Africa;Kandahar=Afghanistan;Samarkand=Uzbekistan;Almaty=Kazakhstan;Batumi=Georgia;Thessaloniki=Greece;Gothenburg=Sweden;Bergen=Norway;Tampere=Finland;Cork=Ireland;Split=Croatia;Odesa=Ukraine;Varna=Bulgaria;Medellin=Colombia;Guayaquil=Ecuador;Cusco=Peru;Valparaiso=Chile;Guadalajara=Mexico;Cebu=Philippines;Da Nang=Vietnam;Chittagong=Bangladesh;Mandalay=Myanmar;Auckland=New Zealand;Kumasi=Ghana;Douala=Cameroon;Abidjan=Ivory Coast`],
['world', 'brand', 'Which country does {} come from?', '', 14, 34, `
Toyota=Japan;Ferrari=Italy;BMW=Germany;Apple=United States;Samsung=South Korea;IKEA=Sweden;LEGO=Denmark;Nokia=Finland;Rolex=Switzerland;Chanel=France;McDonald's=United States;Mercedes-Benz=Germany;Sony=Japan;Huawei=China;Zara=Spain;Lamborghini=Italy;Adidas=Germany;Nintendo=Japan;Hyundai=South Korea;Renault=France;Volvo=Sweden;Land Rover=United Kingdom;Nestle=Switzerland;Philips=Netherlands;Gucci=Italy;Spotify=Sweden;H&M=Sweden;Lenovo=China;Puma=Germany;Michelin=France;Aramco=Saudi Arabia;Emirates airline=United Arab Emirates;Nutella=Italy;Red Bull=Austria;Skoda=Czechia;SEAT=Spain;Aston Martin=United Kingdom;Dacia=Romania;Tata=India;Proton=Malaysia;BlackBerry=Canada;Bombardier=Canada;Embraer=Brazil;Swarovski=Austria;Pandora jewellery=Denmark;Bang & Olufsen=Denmark;Havaianas=Brazil;Mango clothes=Spain;Heinz ketchup=United States;Lindt=Switzerland;Ryanair=Ireland;Almarai=Saudi Arabia;Jollibee=Philippines;Beko=Turkey;TikTok's owner ByteDance=China;Booking.com=Netherlands`],

['science', 'elem', 'What is the chemical symbol for {}?', 'Which element has the symbol {}?', 14, 38, `
gold=Au;silver=Ag;iron=Fe;oxygen=O;hydrogen=H;carbon=C;helium=He;nitrogen=N;copper=Cu;calcium=Ca;neon=Ne;aluminium=Al;zinc=Zn;sodium=Na;lead=Pb;potassium=K;mercury=Hg;tin=Sn;sulfur=S;chlorine=Cl;magnesium=Mg;silicon=Si;phosphorus=P;iodine=I;fluorine=F;uranium=U;platinum=Pt;titanium=Ti;nickel=Ni;lithium=Li;argon=Ar;boron=B;tungsten=W;radium=Ra;plutonium=Pu;chromium=Cr;cobalt=Co;krypton=Kr;manganese=Mn;arsenic=As;bromine=Br;xenon=Xe;radon=Rn;barium=Ba;beryllium=Be;bismuth=Bi;antimony=Sb;cadmium=Cd;caesium=Cs;gallium=Ga;germanium=Ge;palladium=Pd;rubidium=Rb;selenium=Se;strontium=Sr;vanadium=V;zirconium=Zr;scandium=Sc;yttrium=Y;iridium=Ir;osmium=Os;rhodium=Rh;tantalum=Ta;tellurium=Te;thallium=Tl;thorium=Th;indium=In;hafnium=Hf;niobium=Nb;molybdenum=Mo;neodymium=Nd;polonium=Po;francium=Fr;einsteinium=Es;americium=Am;curium=Cm`],
['science', 'inv', 'Who is best known for {}?', '', 6, 24, `
the telephone=Alexander Graham Bell;the theory of evolution=Charles Darwin;the light bulb that lasted=Thomas Edison;the first powered flight=The Wright brothers;the theory of relativity=Albert Einstein;the laws of motion=Isaac Newton;discovering penicillin=Alexander Fleming;the World Wide Web=Tim Berners-Lee;dynamite=Alfred Nobel;the first vaccine, for smallpox=Edward Jenner;discovering radium=Marie Curie;the radio telegraph=Guglielmo Marconi;the alternating current motor=Nikola Tesla;the periodic table=Dmitri Mendeleev;the hot air balloon=The Montgolfier brothers;milk that stays safe, by heating it=Louis Pasteur;putting the Sun at the centre of the planets=Nicolaus Copernicus;the laws of planetary motion=Johannes Kepler;breaking the Enigma code=Alan Turing;shouting "Eureka!" in the bath=Archimedes;the theorem of right-angled triangles=Pythagoras;reading for the blind by touch=Louis Braille;the dots and dashes of the telegraph=Samuel Morse;the steam engine that worked well=James Watt;the laws of heredity in peas=Gregor Mendel;the expanding universe=Edwin Hubble;X-rays=Wilhelm Rontgen;the uncertainty principle=Werner Heisenberg;the cat that is both alive and dead=Erwin Schrodinger;the mercury thermometer scale=Daniel Fahrenheit;the first electric battery=Alessandro Volta;electromagnetic induction=Michael Faraday;the polio vaccine of 1955=Jonas Salk;the Rubik's Cube=Erno Rubik;the diesel engine=Rudolf Diesel;the moons of Jupiter seen by telescope=Galileo Galilei;continental drift=Alfred Wegener;the electron=J. J. Thomson;the radiation of black holes=Stephen Hawking;the first mechanical computer design=Charles Babbage`],
['science', 'study', 'What is {} the study of?', 'What is the study of {} called?', 4, 14, `
biology=living things;astronomy=stars and planets;botany=plants;zoology=animals;geology=rocks and the Earth;psychology=the mind;archaeology=people of the past, by digging;meteorology=weather;palaeontology=fossils;cardiology=the heart;dermatology=the skin;neurology=nerves and the brain;genetics=how traits are passed on;ecology=living things and their surroundings;linguistics=language;ophthalmology=the eyes;haematology=blood;nephrology=kidneys;volcanology=volcanoes;oncology=cancer;etymology=where words come from;numismatics=coins;toxicology=poisons;cryptography=secret codes;acoustics=sound;optics=light;osteology=bones;virology=viruses;speleology=caves;vexillology=flags;horology=clocks and time;dendrochronology=tree rings`],
['science', 'phobia', 'What is someone with {} afraid of?', '', 0, 8, `
arachnophobia=spiders;claustrophobia=small closed spaces;acrophobia=heights;hydrophobia=water;aerophobia=flying;agoraphobia=open or crowded places;ophidiophobia=snakes;nyctophobia=the dark;cynophobia=dogs;ailurophobia=cats;coulrophobia=clowns;astraphobia=thunder and lightning;pyrophobia=fire;trypanophobia=needles;ornithophobia=birds;entomophobia=insects;triskaidekaphobia=the number 13;xenophobia=strangers;mysophobia=germs and dirt;glossophobia=speaking in public;nomophobia=being without a phone;bibliophobia=books`],
['science', 'unit', 'What is measured in {}?', '', 2, 8, `
metres=length;kilograms=mass;volts=electric voltage;watts=power;decibels=how loud a sound is;hertz=frequency;newtons=force;joules=energy;amperes=electric current;pascals=pressure;ohms=electrical resistance;light-years=distances between stars;knots=speed at sea;carats=the weight of gems;bytes=computer data;lumens=how much light a lamp gives;degrees Celsius=temperature;moles=the amount of a substance`],

['animals', 'baby', 'What is a baby {} called?', '', 8, 20, `
dog=Puppy;cat=Kitten;cow=Calf;horse=Foal;sheep=Lamb;frog=Tadpole;hen=Chick;goat=Kid;lion=Cub;kangaroo=Joey;duck=Duckling;pig=Piglet;deer=Fawn;goose=Gosling;swan=Cygnet;owl=Owlet;rabbit=Kit;eagle=Eaglet;fish=Fry;butterfly=Caterpillar;hare=Leveret;eel=Elver;fly=Maggot;platypus=Puggle;turkey=Poult;pigeon=Squab;llama=Cria;spider=Spiderling;mosquito=Wriggler`],
['animals', 'group', 'What is the special word for a group of {}?', '', 4, 12, `
fish=School;wolves=Pack;bees=Swarm;elephants=Herd;dolphins=Pod;crows=Murder;puppies=Litter;geese on the ground=Gaggle;monkeys=Troop;owls=Parliament;giraffes=Tower;flamingos=Flamboyance;zebras=Dazzle;rhinos=Crash;ravens=Unkindness;larks=Exaltation;hippos=Bloat;jellyfish=Smack;peacocks=Ostentation;kittens=Kindle;foxes=Skulk;leopards=Leap;tigers=Ambush;porcupines=Prickle;baboons=Congress;starlings=Murmuration;camels=Caravan;moles=Labour;otters on water=Raft;bears=Sleuth`],
['animals', 'home', 'Where does a {} live?', '', 5, 10, `
bird=Nest;bee=Hive;spider=Web;lion=Den;rabbit=Burrow;horse=Stable;beaver=Lodge;squirrel=Drey;badger=Sett;hare=Form;otter=Holt;pigeon kept by people=Loft`],
['animals', 'native', 'Where do {} live in the wild?', '', 6, 16, `
kangaroos=Australia;giant pandas=China;lemurs=Madagascar;polar bears=The Arctic;emperor penguins=Antarctica;llamas=South America;kiwis=New Zealand;Komodo dragons=Indonesia;bald eagles=North America;Arabian oryx=Arabia;okapis=DR Congo;gelada monkeys=Ethiopia;capybaras=South America;anacondas=South America;Barbary macaques=Morocco and Algeria;Japanese macaques that bathe in hot springs=Japan`],
['animals', 'adj', 'Which animal does "{}" describe?', 'Which word means "like a {}"?', 3, 8, `
canine=dog;feline=cat;equine=horse;bovine=cow;porcine=pig;aquiline=eagle;leonine=lion;ursine=bear;lupine=wolf;vulpine=fox;simian=monkey;ovine=sheep;avian=bird;elephantine=elephant;serpentine=snake;corvine=crow;murine=mouse;piscine=fish;caprine=goat;cervine=deer`],

['history', 'when', '{}: which year?', '', 14, 50, `
the first person walks on the Moon=1969;World War II ends=1945;World War I begins=1914;the Titanic sinks=1912;the Berlin Wall falls=1989;Columbus reaches the Americas=1492;the US declares independence=1776;the Kingdom of Saudi Arabia is founded=1932;the French Revolution begins=1789;the first iPhone goes on sale=2007;World War II begins=1939;World War I ends=1918;the Soviet Union breaks up=1991;the UAE is founded=1971;the Wright brothers fly=1903;the United Nations is founded=1945;the Ottomans take Constantinople=1453;India becomes independent=1947;the Suez Canal opens=1869;the Eiffel Tower opens=1889;the Battle of Waterloo=1815;Mandela becomes president=1994;the first person goes into space=1961;Everest is first climbed=1953;the Chernobyl disaster=1986;the Panama Canal opens=1914;the first modern Olympics=1896;the Battle of Hastings=1066;Magna Carta is sealed=1215;the Great Fire of London=1666;the Russian Revolution=1917;Tutankhamun's tomb is found=1922;the first heart transplant=1967;the euro notes arrive=2002;the first email with an @ sign=1971;YouTube starts=2005;Facebook starts=2004;the Channel Tunnel opens=1994;Dolly the sheep is born=1996;the Burj Khalifa opens=2010;the San Francisco earthquake and fire=1906;the American Civil War begins=1861;Krakatoa erupts=1883;penicillin is discovered=1928;the Wall Street Crash=1929;Pluto is discovered=1930;the Hindenburg airship burns=1937;colour film "The Wizard of Oz" comes out=1939;the structure of DNA is described=1953;Sputnik is launched=1957;OPEC is founded=1960;the Cuban missile crisis=1962;Hong Kong returns to China=1997;Pearl Harbor is attacked=1941;the Normandy landings=1944;Egypt becomes independent=1922;Algeria becomes independent=1962;the Aswan High Dam is finished=1970;the oil embargo by Arab producers=1973;Lisbon's great earthquake=1755;Captain Cook reaches Australia's east coast=1770;Napoleon invades Russia=1812;Queen Victoria takes the throne=1837;the Crimean War begins=1853;Krak des Chevaliers falls to Baybars=1271;the Mongols take Baghdad=1258;Saladin takes Jerusalem=1187;Granada falls=1492;the Spanish Armada sails=1588;the Taj Mahal is begun=1632;the Battle of Ain Jalut=1260;Marco Polo sets off for China=1271;Tariq ibn Ziyad crosses into Spain=711;Charlemagne is crowned emperor=800;the Western Roman Empire falls=476;Vesuvius buries Pompeii=79`],
['history', 'who', '{} was a leader of which country?', '', 6, 18, `
Winston Churchill=United Kingdom;Abraham Lincoln=United States;Nelson Mandela=South Africa;Napoleon Bonaparte=France;Joseph Stalin=Soviet Union;Mao Zedong=China;Mustafa Kemal Ataturk=Turkey;Fidel Castro=Cuba;Gamal Abdel Nasser=Egypt;Jawaharlal Nehru=India;Margaret Thatcher=United Kingdom;Otto von Bismarck=Germany;King Faisal=Saudi Arabia;Sheikh Zayed=United Arab Emirates;Habib Bourguiba=Tunisia;Haile Selassie=Ethiopia;Benito Mussolini=Italy;Ho Chi Minh=Vietnam;Muhammad Ali Jinnah=Pakistan;King Hussein=Jordan;Simon Bolivar=Gran Colombia;Emperor Hirohito=Japan;Sultan Qaboos=Oman;Lee Kuan Yew=Singapore;Kwame Nkrumah=Ghana;Jomo Kenyatta=Kenya;Juan Peron=Argentina;Francisco Franco=Spain;Sukarno=Indonesia;Josip Broz Tito=Yugoslavia;Houari Boumediene=Algeria;Salvador Allende=Chile;Thomas Sankara=Burkina Faso;Ben Chifley=Australia`],
['history', 'anc', '{}: which ancient people?', '', 4, 10, `
Pyramids and pharaohs=Egyptians;Gladiators and the Colosseum=Romans;Sparta and Athens=Greeks;Longships and runes=Vikings;Babylon's Hanging Gardens=Babylonians;Machu Picchu=Incas;Tenochtitlan on a lake=Aztecs;Petra carved in rock=Nabataeans;The first alphabet, spread by traders from Tyre=Phoenicians;Hannibal's elephants=Carthaginians;Persepolis=Persians;The first writing, at Uruk=Sumerians;Chichen Itza=Maya;Nineveh and winged bulls=Assyrians;The Marib Dam=Sabaeans;Hattusa and iron weapons=Hittites;Knossos and the bull dancers=Minoans;Meroe's pyramids=Kushites;Mohenjo-daro=Indus Valley people`],

['sport', 'ath', 'Which sport is {} known for?', '', 16, 46, `
Lionel Messi=Football;Roger Federer=Tennis;Michael Jordan=Basketball;Muhammad Ali=Boxing;Tiger Woods=Golf;Usain Bolt=Sprinting;Michael Phelps=Swimming;Lewis Hamilton=Formula 1;Khabib Nurmagomedov=Mixed martial arts;Simone Biles=Gymnastics;Tony Hawk=Skateboarding;Sachin Tendulkar=Cricket;Magnus Carlsen=Chess;Tom Brady=American football;Babe Ruth=Baseball;Wayne Gretzky=Ice hockey;Rafael Nadal=Tennis;LeBron James=Basketball;Mohamed Salah=Football;Michael Schumacher=Formula 1;Serena Williams=Tennis;Mike Tyson=Boxing;Mo Farah=Distance running;Ronnie O'Sullivan=Snooker;Valentino Rossi=Motorcycle racing;Lance Armstrong=Cycling;Jonah Lomu=Rugby;Eliud Kipchoge=Distance running;Kobe Bryant=Basketball;Sami Al-Jaber=Football;Novak Djokovic=Tennis;Ayrton Senna=Formula 1;Garry Kasparov=Chess;Nadia Comaneci=Gymnastics;Ma Long=Table tennis;Lin Dan=Badminton;Kelly Slater=Surfing;Lindsey Vonn=Skiing;Shaun White=Snowboarding;Hicham El Guerrouj=Distance running;Phil Taylor=Darts;Steve Redgrave=Rowing;Yuzuru Hanyu=Figure skating;Jahangir Khan=Squash;Virat Kohli=Cricket;Jack Nicklaus=Golf;Mark Cavendish=Cycling;Teddy Riner=Judo;Hakuho=Sumo;Armand Duplantis=Pole vault;Ben Ainslie=Sailing;Sebastien Loeb=Rallying;Nasser Al-Attiyah=Rallying;Karch Kiraly=Volleyball;Nikola Karabatic=Handball;Stephen Hendry=Snooker;Sergey Bubka=Pole vault;Ons Jabeur=Tennis;Greg Louganis=Diving;Naim Suleymanoglu=Weightlifting;Charlotte Dujardin=Dressage riding;Alex Honnold=Rock climbing`],
['sport', 'nat', 'Which country did {} represent?', '', 14, 32, `
Pele=Brazil;Diego Maradona=Argentina;Zinedine Zidane=France;David Beckham=England;Cristiano Ronaldo=Portugal;Lionel Messi=Argentina;Mohamed Salah=Egypt;Andres Iniesta=Spain;Usain Bolt=Jamaica;Luka Modric=Croatia;Johan Cruyff=Netherlands;Zlatan Ibrahimovic=Sweden;Neymar=Brazil;Erling Haaland=Norway;Robert Lewandowski=Poland;Kevin De Bruyne=Belgium;Francesco Totti=Italy;Franz Beckenbauer=Germany;Didier Drogba=Ivory Coast;Samuel Eto'o=Cameroon;George Weah=Liberia;Luis Suarez=Uruguay;Hakim Ziyech=Morocco;Riyad Mahrez=Algeria;Sadio Mane=Senegal;Son Heung-min=South Korea;Sami Al-Jaber=Saudi Arabia;Majed Abdullah=Saudi Arabia;Gareth Bale=Wales;Roger Federer=Switzerland;Novak Djokovic=Serbia;Rafael Nadal=Spain;Eliud Kipchoge=Kenya;Haile Gebrselassie=Ethiopia;Paavo Nurmi=Finland;Hristo Stoichkov=Bulgaria;Gheorghe Hagi=Romania;Ferenc Puskas=Hungary;Eusebio=Portugal;Andriy Shevchenko=Ukraine;Lev Yashin=Soviet Union;Peter Schmeichel=Denmark;Jay-Jay Okocha=Nigeria;Asamoah Gyan=Ghana;Hugo Sanchez=Mexico;Carlos Valderrama=Colombia;Keylor Navas=Costa Rica;Ali Daei=Iran;Younis Mahmoud=Iraq;Hidetoshi Nakata=Japan;Omar Abdulrahman=United Arab Emirates;Almoez Ali=Qatar;Niki Lauda=Austria;Fernando Alonso=Spain;Max Verstappen=Netherlands;Kimi Raikkonen=Finland;Ian Thorpe=Australia;Henrikh Mkhitaryan=Armenia;Arda Guler=Turkey;Khvicha Kvaratskhelia=Georgia`],
['sport', 'club', 'In which country does {} play?', '', 14, 34, `
Real Madrid=Spain;Manchester United=England;Bayern Munich=Germany;Juventus=Italy;Paris Saint-Germain=France;Ajax=Netherlands;Benfica=Portugal;Celtic=Scotland;Al-Hilal=Saudi Arabia;Al Ahly=Egypt;Boca Juniors=Argentina;Flamengo=Brazil;Galatasaray=Turkey;Inter Miami=United States;Atletico Madrid=Spain;Arsenal=England;Borussia Dortmund=Germany;AC Milan=Italy;Marseille=France;PSV Eindhoven=Netherlands;Porto=Portugal;Rangers=Scotland;Al-Ittihad of Jeddah=Saudi Arabia;Zamalek=Egypt;River Plate=Argentina;Santos=Brazil;Fenerbahce=Turkey;Olympiacos=Greece;Club Brugge=Belgium;Red Star Belgrade=Serbia;Shakhtar Donetsk=Ukraine;Dinamo Zagreb=Croatia;Raja Casablanca=Morocco;Esperance de Tunis=Tunisia;Al Sadd=Qatar;Al Ain=United Arab Emirates;Red Bull Salzburg=Austria;FC Basel=Switzerland;FC Copenhagen=Denmark;Malmo FF=Sweden;Rosenborg=Norway;Slavia Prague=Czechia;Legia Warsaw=Poland;Ferencvaros=Hungary;Kaizer Chiefs=South Africa;TP Mazembe=DR Congo;Club America=Mexico;Colo-Colo=Chile;Penarol=Uruguay;Urawa Red Diamonds=Japan;Persepolis FC=Iran;Al-Wehdat=Jordan;Jeonbuk Motors=South Korea;Steaua Bucharest=Romania;USM Alger=Algeria;Asante Kotoko=Ghana`],
['sport', 'term', 'In which sport do you hear "{}"?', '', 6, 16, `
Offside trap and corner kick=Football;Slam dunk=Basketball;Home run=Baseball;Hole in one=Golf;Deuce=Tennis;Checkmate=Chess;Touchdown=American football;Knockout and jab=Boxing;Strike and spare=Bowling;Pit stop=Motor racing;Scrum=Rugby;Wicket=Cricket;Bullseye=Darts;Spike and libero=Volleyball;Birdie and bogey=Golf;Power play and puck=Ice hockey;Peloton=Cycling;En garde=Fencing;Ippon=Judo;Triple axel=Figure skating;Coxswain=Rowing;Belay=Rock climbing;Half-pipe=Snowboarding;Clean and jerk=Weightlifting;Pommel horse=Gymnastics;Chukka=Polo;Skip and hammer stone=Curling;Hang ten=Surfing;Break of 147=Snooker;Spinnaker=Sailing;Baton handover=Relay running;Piste-side slalom gates=Skiing`],

['screen', 'char', 'In which film or series is {}?', '', 20, 48, `
Simba=The Lion King;Elsa=Frozen;Buzz Lightyear=Toy Story;Darth Vader=Star Wars;Gandalf=The Lord of the Rings;Hermione=Harry Potter;Donkey, who never stops talking=Shrek;Jack Sparrow=Pirates of the Caribbean;Sulley and Mike=Monsters, Inc.;Lightning McQueen=Cars;Dory=Finding Nemo;Gru=Despicable Me;Po the panda=Kung Fu Panda;Toothless=How to Train Your Dragon;Neo=The Matrix;Katniss=The Hunger Games;Bart=The Simpsons;Pikachu=Pokemon;Baloo=The Jungle Book;the Genie=Aladdin;Edna Mode=The Incredibles;Remy=Ratatouille;Miguel, who plays guitar in the Land of the Dead=Coco;Baymax=Big Hero 6;Judy Hopps=Zootopia;Maui=Moana;Mirabel=Encanto;Optimus Prime=Transformers;Jack and Rose=Titanic;Marty McFly=Back to the Future;Indiana Jones=Raiders of the Lost Ark;Maximus=Gladiator;Lieutenant Dan=Forrest Gump;Sid the sloth=Ice Age;Alex the lion=Madagascar;Eleven=Stranger Things;Walter White=Breaking Bad;Jon Snow=Game of Thrones;Mr. Miyagi=The Karate Kid;Ellie and Dr. Grant, among dinosaurs=Jurassic Park;Rapunzel in a tower with Flynn=Tangled;Merida=Brave;Belle=Beauty and the Beast;Ariel=The Little Mermaid;Cruella=101 Dalmatians;Paul Atreides=Dune;Jake Sully=Avatar;Cooper and Murph=Interstellar;Chihiro=Spirited Away;Lumiere the candlestick=Beauty and the Beast;Professor X=X-Men;Willy Wonka=Charlie and the Chocolate Factory;Apollo Creed=Rocky;John McClane=Die Hard;Ethan Hunt=Mission: Impossible;Dominic Toretto=Fast & Furious;Ripley=Alien;Sarah Connor=The Terminator;Dorothy and Toto=The Wizard of Oz;Atticus Finch=To Kill a Mockingbird;Michael Scott=The Office;Chandler and Joey=Friends;Sasuke=Naruto;Luffy=One Piece;Goku=Dragon Ball;Captain Majed=Captain Tsubasa;Eren Yeager=Attack on Titan;Light Yagami=Death Note;Tanjiro=Demon Slayer;Totoro=My Neighbor Totoro`],
['screen', 'dir', 'Who directed "{}"?', '', 6, 20, `
Titanic=James Cameron;Jurassic Park=Steven Spielberg;Inception=Christopher Nolan;The Lord of the Rings=Peter Jackson;Star Wars (1977)=George Lucas;Home Alone=Chris Columbus;Avatar=James Cameron;E.T.=Steven Spielberg;Interstellar=Christopher Nolan;Gladiator=Ridley Scott;Jaws=Steven Spielberg;Spirited Away=Hayao Miyazaki;The Dark Knight=Christopher Nolan;Forrest Gump=Robert Zemeckis;Edward Scissorhands=Tim Burton;Psycho=Alfred Hitchcock;The Message=Moustapha Akkad;Dune (2021)=Denis Villeneuve;The Godfather=Francis Ford Coppola;Barbie=Greta Gerwig;2001: A Space Odyssey=Stanley Kubrick;Seven Samurai=Akira Kurosawa;The Grand Budapest Hotel=Wes Anderson;Parasite=Bong Joon-ho;Mad Max: Fury Road=George Miller;The Shape of Water=Guillermo del Toro;The Hurt Locker=Kathryn Bigelow;Gravity=Alfonso Cuaron;Lawrence of Arabia=David Lean;The Social Network=David Fincher;Hugo=Martin Scorsese;La La Land=Damien Chazelle;The Sixth Sense=M. Night Shyamalan;Black Panther=Ryan Coogler;Life of Pi=Ang Lee;Wonder Woman=Patty Jenkins;Citizen Kane=Orson Welles;Modern Times=Charlie Chaplin;Life Is Beautiful=Roberto Benigni;Capernaum=Nadine Labaki;Wadjda=Haifaa al-Mansour;Metropolis=Fritz Lang;Moonlight=Barry Jenkins;Rocky=John G. Avildsen`],
['screen', 'hero', 'What is the real name of {}?', 'Who is {} better known as?', 6, 14, `
Spider-Man=Peter Parker;Batman=Bruce Wayne;Superman=Clark Kent;Iron Man=Tony Stark;Captain America=Steve Rogers;the Hulk=Bruce Banner;Wonder Woman=Diana Prince;Black Widow=Natasha Romanoff;the Flash=Barry Allen;Wolverine=Logan;Doctor Strange=Stephen Strange;Black Panther=T'Challa;Ant-Man=Scott Lang;Hawkeye=Clint Barton;Aquaman=Arthur Curry;Catwoman=Selina Kyle;Magneto=Erik Lehnsherr;Professor X=Charles Xavier;Captain Marvel=Carol Danvers;the Winter Soldier=Bucky Barnes;Star-Lord=Peter Quill;Scarlet Witch=Wanda Maximoff;the Penguin=Oswald Cobblepot;Venom's host=Eddie Brock;Robin, the first one=Dick Grayson;Supergirl=Kara Zor-El;the Green Goblin=Norman Osborn;Doctor Octopus=Otto Octavius;Storm=Ororo Munroe;Cyclops=Scott Summers;Falcon=Sam Wilson;War Machine=James Rhodes`],

['arts', 'book', 'Who wrote "{}"?', 'Which of these did {} write?', 8, 30, `
Harry Potter=J. K. Rowling;Romeo and Juliet=William Shakespeare;The Lord of the Rings=J. R. R. Tolkien;Alice in Wonderland=Lewis Carroll;Charlie and the Chocolate Factory=Roald Dahl;Oliver Twist=Charles Dickens;Sherlock Holmes stories=Arthur Conan Doyle;The Little Prince=Antoine de Saint-Exupery;The Jungle Book=Rudyard Kipling;Peter Pan=J. M. Barrie;Frankenstein=Mary Shelley;Pride and Prejudice=Jane Austen;Animal Farm=George Orwell;The Alchemist=Paulo Coelho;Around the World in Eighty Days=Jules Verne;The Hunger Games=Suzanne Collins;The Chronicles of Narnia=C. S. Lewis;Murder on the Orient Express=Agatha Christie;Les Miserables=Victor Hugo;War and Peace=Leo Tolstoy;Don Quixote=Miguel de Cervantes;The Odyssey=Homer;Treasure Island=Robert Louis Stevenson;Gulliver's Travels=Jonathan Swift;Robinson Crusoe=Daniel Defoe;Dracula=Bram Stoker;The Adventures of Tom Sawyer=Mark Twain;The Three Musketeers=Alexandre Dumas;The Old Man and the Sea=Ernest Hemingway;The Prophet=Kahlil Gibran;The Cairo Trilogy=Naguib Mahfouz;One Hundred Years of Solitude=Gabriel Garcia Marquez;Crime and Punishment=Fyodor Dostoevsky;The Great Gatsby=F. Scott Fitzgerald;To Kill a Mockingbird=Harper Lee;Jane Eyre=Charlotte Bronte;Wuthering Heights=Emily Bronte;The Metamorphosis=Franz Kafka;Moby-Dick=Herman Melville;The Divine Comedy=Dante Alighieri;The Canterbury Tales=Geoffrey Chaucer;Things Fall Apart=Chinua Achebe;Season of Migration to the North=Tayeb Salih;Men in the Sun=Ghassan Kanafani;Cities of Salt=Abdelrahman Munif;The Kite Runner=Khaled Hosseini;Brave New World=Aldous Huxley;Fahrenheit 451=Ray Bradbury;Dune=Frank Herbert;The Time Machine=H. G. Wells;The Handmaid's Tale=Margaret Atwood;Life of Pi=Yann Martel;The Stranger=Albert Camus;Faust=Johann Wolfgang von Goethe;A Doll's House=Henrik Ibsen;The Name of the Rose=Umberto Eco;Heidi=Johanna Spyri;Pippi Longstocking=Astrid Lindgren;The Gruffalo=Julia Donaldson;Matilda=Roald Dahl;Hamlet=William Shakespeare;Nineteen Eighty-Four=George Orwell;The Hobbit=J. R. R. Tolkien;A Christmas Carol=Charles Dickens;Emma=Jane Austen;Anna Karenina=Leo Tolstoy;The Count of Monte Cristo=Alexandre Dumas`],
['arts', 'paint', 'Who painted "{}"?', 'Which of these did {} paint?', 3, 12, `
The Starry Night=Vincent van Gogh;The Last Supper=Leonardo da Vinci;The Scream=Edvard Munch;Guernica=Pablo Picasso;Girl with a Pearl Earring=Johannes Vermeer;The Persistence of Memory=Salvador Dali;The Birth of Venus=Sandro Botticelli;Water Lilies=Claude Monet;The Kiss=Gustav Klimt;The Night Watch=Rembrandt;The Creation of Adam=Michelangelo;Sunflowers=Vincent van Gogh;American Gothic=Grant Wood;The Two Fridas=Frida Kahlo;The School of Athens=Raphael;Las Meninas=Diego Velazquez;The Great Wave off Kanagawa=Katsushika Hokusai;Nighthawks=Edward Hopper;The Son of Man=Rene Magritte;Liberty Leading the People=Eugene Delacroix;The Tortoise Trainer=Osman Hamdi Bey;Whistler's Mother=James McNeill Whistler;The Garden of Earthly Delights=Hieronymus Bosch;The Hay Wain=John Constable;The Fighting Temeraire=J. M. W. Turner;Composition with Red, Blue and Yellow=Piet Mondrian;Sunday Afternoon on La Grande Jatte=Georges Seurat;Campbell's Soup Cans=Andy Warhol;The Third of May 1808=Francisco Goya;The Ambassadors=Hans Holbein the Younger;Wanderer above the Sea of Fog=Caspar David Friedrich;The Card Players=Paul Cezanne`],
['arts', 'song', 'Who sang "{}"?', '', 14, 34, `
Thriller=Michael Jackson;Set Fire to the Rain=Adele;Shape of You=Ed Sheeran;Baby=Justin Bieber;Let It Be=The Beatles;Shake It Off=Taylor Swift;Bohemian Rhapsody=Queen;Bad Guy=Billie Eilish;Waka Waka=Shakira;Firework=Katy Perry;Happy=Pharrell Williams;Gangnam Style=PSY;Dancing Queen=ABBA;Uptown Funk=Bruno Mars;Halo=Beyonce;Umbrella=Rihanna;Poker Face=Lady Gaga;Someone Like You=Adele;Billie Jean=Michael Jackson;Yellow=Coldplay;Blinding Lights=The Weeknd;Believer=Imagine Dragons;Numb=Linkin Park;Lose Yourself=Eminem;Hips Don't Lie=Shakira;Despacito=Luis Fonsi;My Heart Will Go On=Celine Dion;Imagine=John Lennon;Hotel California=Eagles;Sweet Child O' Mine=Guns N' Roses;Wonderwall=Oasis;With or Without You=U2;Smells Like Teen Spirit=Nirvana;Rolling in the Deep=Adele;Levitating=Dua Lipa;Drivers License=Olivia Rodrigo;As It Was=Harry Styles;Hey Ya!=OutKast;Take On Me=a-ha;Eye of the Tiger=Survivor;The Final Countdown=Europe;Africa=Toto;Every Breath You Take=The Police;Stairway to Heaven=Led Zeppelin;Another Brick in the Wall=Pink Floyd;Like a Prayer=Madonna;Purple Rain=Prince;Superstition=Stevie Wonder;What a Wonderful World=Louis Armstrong;Three Little Birds=Bob Marley;Jolene=Dolly Parton;Rocket Man=Elton John;Heroes=David Bowie;Viva la Vida=Coldplay;Enter Sandman=Metallica;Zombie=The Cranberries;Aicha=Khaled;Enta Omri=Umm Kulthum;Tamally Maak=Amr Diab;Al Amaken=Mohammed Abdu`],

['food', 'dish', 'Which country is {} from?', '', 16, 40, `
sushi=Japan;pizza=Italy;tacos=Mexico;paella=Spain;kimchi=South Korea;ratatouille=France;pho=Vietnam;kabsa=Saudi Arabia;koshari=Egypt;moussaka with aubergine=Greece;borscht=Ukraine;pad thai=Thailand;fish and chips=United Kingdom;ramen=Japan;lasagne=Italy;Peking duck=China;tagine=Morocco;biryani=India;mansaf=Jordan;goulash=Hungary;fondue=Switzerland;ceviche=Peru;poutine=Canada;moules-frites=Belgium;meatballs with lingonberry jam=Sweden;pretzels=Germany;feijoada=Brazil;tabbouleh=Lebanon;brik with egg=Tunisia;nasi goreng=Indonesia;pierogi=Poland;tzatziki=Greece;gazpacho=Spain;tiramisu=Italy;burritos=Mexico;dim sum=China;bibimbap=South Korea;tom yum soup=Thailand;Irish stew=Ireland;mandi=Yemen;ful medames=Egypt;masgouf, grilled river fish=Iraq;ghormeh sabzi=Iran;khachapuri=Georgia;plov, the national dish=Uzbekistan;injera=Ethiopia;thieboudienne, rice with fish=Senegal;Wiener schnitzel=Austria;smorrebrod=Denmark;pastel de nata=Portugal;bobotie=South Africa;asado with chimichurri=Argentina;arepas=Venezuela;momo dumplings=Nepal;adobo=Philippines;banh mi=Vietnam;okonomiyaki=Japan;bunny chow=South Africa;hoppers, bowl-shaped pancakes=Sri Lanka;stroopwafels=Netherlands;amok fish curry=Cambodia;chilli crab=Singapore;iskender kebab=Turkey;harira=Morocco;bazeen=Libya;Nabulsi kunafa=Palestine;tostones and ropa vieja=Cuba`],
['food', 'from', 'What is {} made from?', '', 6, 14, `
flour=Wheat;butter=Cream;ketchup=Tomatoes;peanut butter=Peanuts;crisps=Potatoes;gelatine=Animal collagen;polenta=Cornmeal;tapioca=Cassava;paprika=Dried peppers;sumac=Red berries;miso=Fermented soybeans;soba noodles=Buckwheat;sauerkraut=Cabbage;baba ghanoush=Aubergine;tzatziki=Yoghurt and cucumber;porridge=Oats;maple syrup=Tree sap;agar=Seaweed;dibs=Dates;saffron=Crocus flowers;poi=Taro root`],

['arabia', 'means', 'What does the Arabic word "{}" mean in English?', 'What is "{}" in Arabic?', 12, 34, `
shams=sun;qamar=moon;bahr=sea;kitab=book;bayt=house;walad=boy;bint=girl;ma'=water;khubz=bread;qalb=heart;madrasa=school;asad=lion;najm=star;jabal=mountain;sayyara=car;nar=fire;shajara=tree;warda=rose;tayr=bird;samak=fish;bab=door;layl=night;yawm=day;sadiq=friend;malik=king;hisan=horse;jamal=camel;dhahab=gold;tariq=road;suq=market;matar=rain;rih=wind;ramad=ashes;raml=sand;qalam=pen;miftah=key;tuffah=apple;tamr=dates;asal=honey;milh=salt;sukkar=sugar;safina=ship;ta'ira=plane;saqr=falcon;dhi'b=wolf;arnab=rabbit;qitt=cat;kalb=dog;fil=elephant;'ayn=eye;yad=hand;lisan=tongue;hurriya=freedom;salam=peace;amal=hope;sabr=patience;'ilm=knowledge;hulm=dream`],
['arabia', 'loan', 'Which English word comes from the Arabic "{}"?', '', 6, 18, `
qahwa=coffee;sukkar=sugar;qutn=cotton;laymun=lemon;al-jabr=algebra;zarafa=giraffe;sifr=zero;suffa=sofa;amir al-bahr=admiral;ghazal=gazelle;makhzan=magazine;safar=safari;sharab=syrup;za'faran=saffron;al-kuhl=alcohol;dar as-sina'a=arsenal;matrah=mattress;al-qubba=alcove;ta'rifa=tariff;jarra=jar;mawsim=monsoon;'anbar=amber;qirmiz=crimson;samt ar-ras=zenith;isbanakh=spinach;ghul=ghoul;al-khwarizmi=algorithm;yasmin=jasmine;tamr hindi=tamarind`],
['arabia', 'star', 'What does the star name {} come from in Arabic?', '', 0, 3, `
Aldebaran=The follower;Deneb=The tail;Altair=The flying eagle;Vega=The swooping eagle;Rigel=The foot;Fomalhaut=The mouth of the fish;Algol=The ghoul;Mizar=The waist-cloth;Alphard=The solitary one`],

['brain', 'opp', 'What is the opposite of "{}"?', '', 12, 34, `
hot=Cold;early=Late;empty=Full;brave=Cowardly;ancient=Modern;generous=Stingy;victory=Defeat;noisy=Quiet;arrive=Depart;smooth=Rough;deep=Shallow;cheap=Expensive;public=Private;increase=Decrease;polite=Rude;artificial=Natural;maximum=Minimum;accept=Refuse;guilty=Innocent;temporary=Permanent;flexible=Rigid;optimist=Pessimist;transparent=Opaque;scarce=Plentiful;humble=Arrogant;vertical=Horizontal;attack=Defend;tragedy=Comedy;import=Export;reveal=Conceal;ascend=Descend;voluntary=Compulsory;barren=Fertile;frugal=Wasteful;lucid=Confused;diligent=Lazy;novice=Expert;hostile=Friendly;taciturn=Talkative;benevolent=Cruel;verbose=Brief;antagonise=Befriend;nocturnal=Diurnal;prudent=Reckless;concave=Convex;zenith=Nadir`],
['brain', 'syn', 'Which word means almost the same as "{}"?', '', 12, 32, `
happy=Joyful;big=Huge;quick=Fast;angry=Furious;begin=Start;clever=Smart;tired=Sleepy;scared=Afraid;wealthy=Rich;tiny=Minute;silent=Mute;famous=Well-known;odd=Strange;courage=Bravery;error=Mistake;vacant=Unoccupied;assist=Help;purchase=Buy;conceal=Hide;brief=Short;gather=Collect;delicious=Tasty;fragile=Breakable;stubborn=Obstinate;abundant=Plentiful;candid=Frank;meticulous=Careful with detail;lethargic=Without energy;serene=Calm;futile=Pointless;eloquent=Well-spoken;tedious=Boring;novel=New;ubiquitous=Everywhere;gregarious=Sociable;ominous=Threatening;resilient=Quick to recover;ambiguous=Unclear;altruistic=Selfless;clandestine=Secret;superfluous=Not needed;loquacious=Chatty;pristine=Untouched`],
['brain', 'short', 'What does {} stand for?', '', 4, 14, `
DIY=Do it yourself;ASAP=As soon as possible;USB=Universal Serial Bus;VIP=Very important person;ATM=Automated teller machine;GPS=Global Positioning System;PDF=Portable Document Format;WWW=World Wide Web;AI=Artificial intelligence;SIM (card)=Subscriber identity module;FAQ=Frequently asked questions;LED=Light-emitting diode;URL=Uniform Resource Locator;RAM=Random access memory;RSVP=Respondez s'il vous plait;HTML=HyperText Markup Language;CPU=Central processing unit;QR (code)=Quick response;GIF=Graphics Interchange Format;PIN=Personal identification number;CEO=Chief executive officer;HDMI=High-Definition Multimedia Interface;VPN=Virtual private network`]
];

/* ---------------------------------------------------------------- spelling
   right,wrong,wrong,wrong */
const SPELL = `
necessary,neccessary,necesary,neccesary
separate,seperate,separete,seperete
definitely,definately,definitly,defanitely
accommodation,accomodation,acommodation,accommadation
embarrass,embarass,embarras,embaras
rhythm,rythm,rhythem,rythem
beautiful,beautifull,beutiful,beatiful
tomorrow,tommorow,tommorrow,tomorow
restaurant,restaraunt,resturant,restaurent
calendar,calender,calander,calandar
receive,recieve,receeve,reciave
believe,beleive,belive,beleave
government,goverment,governmant,govermant
environment,enviroment,envirronment,enviornment
Wednesday,Wensday,Wednsday,Wedensday
February,Febuary,Feburary,Februery
occasion,ocassion,occassion,ocasion
address,adress,addres,adres
business,buisness,bussiness,busness
disappear,dissapear,disapear,dissappear
successful,succesful,sucessful,successfull
weird,wierd,weard,wiered
foreign,foriegn,foreing,forein
library,libary,librery,libarary
knowledge,knowlege,knowladge,nowledge
friend,freind,frend,friand
different,diffrent,diferent,differant
surprise,suprise,surprize,surprice
excellent,excelent,excellant,exellent
immediately,immediatly,imediately,immediatley
conscience,concience,consience,conscence
questionnaire,questionaire,questionnare,questionairre
millennium,millenium,milennium,milenium
mischievous,mischievious,mischevous,mischivous
liaison,liason,laison,liaision
pronunciation,pronounciation,pronunciacion,pronounsiation
maintenance,maintainance,maintenence,maintanance
privilege,priviledge,privelege,privilage
independent,independant,indipendent,independint
language,langauge,languege,langwage`;

/* ---------------------------------------------------------------- endless
   SETS: [topic, level, {name of a thing: items}] - "Which of these is a
   ...?" and "Which is NOT...?". No item may belong to two sets of a family. */
const SETS = [
['animals', 1, { 'a mammal': 'whale,bat,elephant,horse,dolphin,rabbit,camel,tiger,hedgehog,giraffe,mouse,seal,wolf,otter,gorilla,sloth,zebra,squirrel',
  'a bird': 'eagle,penguin,ostrich,falcon,parrot,flamingo,owl,sparrow,crow,pelican,swan,kiwi,toucan,stork,peacock,pigeon',
  'a reptile': 'snake,lizard,crocodile,tortoise,chameleon,gecko,iguana,cobra,alligator,turtle,python',
  'a fish': 'salmon,tuna,shark,clownfish,seahorse,cod,sardine,trout,piranha,swordfish,carp,herring,eel',
  'an insect': 'ant,bee,butterfly,beetle,mosquito,grasshopper,dragonfly,ladybird,cockroach,moth,wasp,cricket,termite' }],
['animals', 3, { 'a marsupial': 'kangaroo,koala,wombat,Tasmanian devil,opossum,wallaby,quokka,bandicoot',
  'a rodent': 'beaver,squirrel,hamster,porcupine,capybara,guinea pig,gerbil,chinchilla,mouse',
  'a primate': 'gorilla,lemur,baboon,orangutan,chimpanzee,gibbon,macaque,marmoset',
  'a bird of prey': 'eagle,falcon,hawk,kite,osprey,buzzard,vulture,kestrel',
  'an amphibian': 'frog,toad,newt,salamander,axolotl,caecilian' }],
['science', 2, { 'a planet': 'Mercury,Venus,Mars,Jupiter,Saturn,Uranus,Neptune,Earth',
  'a moon': 'Titan,Europa,Ganymede,Io,Callisto,Triton,Phobos,Deimos,Enceladus',
  'a star': 'Sirius,Betelgeuse,Vega,Rigel,Polaris,Aldebaran,Antares,Altair',
  'a constellation': 'Orion,Cassiopeia,Ursa Major,Cygnus,Andromeda,Pegasus,Draco,Lyra' }],
['science', 2, { 'a metal': 'iron,copper,tin,zinc,nickel,silver,titanium,aluminium,lead,platinum,cobalt,magnesium,tungsten',
  'a gas at room temperature': 'oxygen,helium,neon,nitrogen,argon,hydrogen,chlorine,krypton,methane',
  'a gemstone': 'ruby,emerald,sapphire,topaz,opal,amethyst,garnet,turquoise',
  'a rock': 'granite,basalt,limestone,marble,sandstone,slate,pumice,obsidian' }],
['science', 2, { 'a bone': 'femur,tibia,skull,rib,humerus,pelvis,collarbone,sternum,ulna,radius,patella',
  'a muscle': 'biceps,triceps,deltoid,hamstring,quadriceps,trapezius,calf muscle,pectoral',
  'an organ': 'heart,liver,kidney,lung,stomach,brain,pancreas,spleen',
  'a part of the eye': 'cornea,iris,retina,pupil,lens,optic nerve' }],
['world', 2, { 'a river': 'Nile,Amazon,Danube,Tigris,Euphrates,Mississippi,Yangtze,Ganges,Thames,Seine,Volga,Mekong,Niger',
  'a mountain': 'Everest,K2,Kilimanjaro,Mont Blanc,Elbrus,Aconcagua,Denali,Ararat,Olympus,Matterhorn',
  'a desert': 'Sahara,Gobi,Kalahari,Atacama,Namib,Thar,Mojave,Rub\\u0027 al Khali',
  'an island': 'Madagascar,Borneo,Sicily,Crete,Java,Sumatra,Corsica,Zanzibar,Tasmania,Bali',
  'a lake': 'Baikal,Victoria,Superior,Titicaca,Tanganyika,Como,Van,Huron' }],
['world', 1, { 'in Africa': 'Kenya,Nigeria,Morocco,Ghana,Senegal,Tunisia,Ethiopia,Angola,Mali,Uganda,Namibia,Zambia,Chad,Algeria',
  'in Europe': 'France,Italy,Spain,Poland,Norway,Austria,Portugal,Greece,Hungary,Ireland,Belgium,Finland,Croatia,Denmark',
  'in South America': 'Brazil,Argentina,Chile,Peru,Colombia,Bolivia,Uruguay,Ecuador,Paraguay,Venezuela',
  'in Asia': 'Japan,India,Thailand,Vietnam,Nepal,Iraq,Oman,Mongolia,Pakistan,Malaysia,Jordan,South Korea' }],
['food', 1, { 'a fruit': 'mango,banana,pineapple,kiwi,papaya,pear,cherry,fig,guava,lychee,pomegranate,apricot',
  'a cheese': 'cheddar,brie,mozzarella,feta,gouda,halloumi,parmesan,camembert,ricotta,edam',
  'a pasta shape': 'penne,spaghetti,farfalle,fusilli,rigatoni,linguine,macaroni,tagliatelle,orzo,ravioli',
  'a spice': 'cumin,cinnamon,turmeric,cardamom,paprika,saffron,clove,nutmeg,sumac,black pepper',
  'a bread': 'baguette,pita,naan,ciabatta,focaccia,tortilla,sourdough,chapati,tamees,brioche' }],
['food', 2, { 'a dessert': 'tiramisu,baklava,creme brulee,kunafa,cheesecake,pavlova,gelato,basbousa,eclair,panna cotta',
  'a soup': 'gazpacho,minestrone,borscht,harira,chowder,tom yum,bouillabaisse,laksa',
  'a sauce': 'pesto,ketchup,mayonnaise,tartare,hollandaise,chimichurri,harissa,barbecue,bechamel',
  'a nut': 'almond,walnut,pistachio,cashew,hazelnut,pecan,macadamia,Brazil nut' }],
['arts', 1, { 'a string instrument': 'violin,guitar,harp,cello,oud,banjo,ukulele,sitar,viola,mandolin,lute',
  'a wind instrument': 'flute,clarinet,trumpet,saxophone,oboe,trombone,tuba,bassoon,ney,recorder,bagpipes',
  'a percussion instrument': 'drum,tambourine,xylophone,triangle,cymbals,maracas,castanets,darbuka,gong,bongos' }],
['arts', 2, { 'a painter': 'Claude Monet,Pablo Picasso,Rembrandt,Salvador Dali,Paul Cezanne,Frida Kahlo,Henri Matisse,Raphael,Edvard Munch,Gustav Klimt',
  'a composer': 'Mozart,Beethoven,Bach,Chopin,Vivaldi,Verdi,Tchaikovsky,Handel,Brahms,Debussy,Schubert',
  'a writer': 'Charles Dickens,Jane Austen,Leo Tolstoy,Victor Hugo,Naguib Mahfouz,Agatha Christie,Mark Twain,Franz Kafka,Jules Verne,Ernest Hemingway',
  'a scientist': 'Isaac Newton,Marie Curie,Albert Einstein,Galileo Galilei,Charles Darwin,Louis Pasteur,Niels Bohr,Nikola Tesla,Ibn al-Haytham',
  'an explorer': 'Marco Polo,Christopher Columbus,Vasco da Gama,James Cook,Ferdinand Magellan,Ibn Battuta,Roald Amundsen,Zheng He' }],
['arts', 3, { 'a dance': 'tango,waltz,salsa,samba,flamenco,ballet,foxtrot,rumba,ardah,dabke',
  'a poetry form': 'sonnet,haiku,limerick,ghazal,ode,qasida,elegy,villanelle',
  'a font': 'Helvetica,Times New Roman,Arial,Comic Sans,Garamond,Futura,Georgia,Verdana',
  'an architecture style': 'Gothic,Baroque,Art Deco,Brutalist,Romanesque,Bauhaus,Rococo' }],
['sport', 1, { 'a footballer': 'Lionel Messi,Zinedine Zidane,Mohamed Salah,Pele,Kylian Mbappe,Thierry Henry,Luka Modric,Karim Benzema,Neymar,Andrea Pirlo',
  'a tennis player': 'Roger Federer,Rafael Nadal,Serena Williams,Novak Djokovic,Andy Murray,Steffi Graf,Ons Jabeur,Bjorn Borg,Maria Sharapova',
  'a basketball player': 'Michael Jordan,LeBron James,Kobe Bryant,Stephen Curry,Shaquille O\\u0027Neal,Magic Johnson,Larry Bird,Dirk Nowitzki',
  'a racing driver': 'Lewis Hamilton,Michael Schumacher,Ayrton Senna,Max Verstappen,Fernando Alonso,Alain Prost,Sebastian Vettel,Niki Lauda',
  'a boxer': 'Muhammad Ali,Mike Tyson,Joe Frazier,George Foreman,Manny Pacquiao,Tyson Fury,Floyd Mayweather,Sugar Ray Leonard' }],
['sport', 2, { 'an English football club': 'Liverpool,Arsenal,Chelsea,Everton,Aston Villa,Newcastle United,Tottenham,Leeds United,West Ham',
  'a Spanish football club': 'Barcelona,Real Madrid,Sevilla,Valencia,Villarreal,Real Betis,Athletic Bilbao,Getafe',
  'an Italian football club': 'Juventus,Napoli,Roma,Lazio,Fiorentina,Atalanta,Inter Milan,Torino,Bologna',
  'a German football club': 'Bayern Munich,Borussia Dortmund,Schalke 04,Werder Bremen,RB Leipzig,Bayer Leverkusen,Hertha Berlin',
  'a Saudi football club': 'Al-Hilal,Al-Nassr,Al-Ittihad,Al-Ahli Jeddah,Al-Shabab Riyadh,Al-Ettifaq,Al-Taawoun,Al-Fateh' }],
['screen', 1, { 'a Pixar film': 'Toy Story,Finding Nemo,Up,Cars,WALL-E,Ratatouille,Coco,Inside Out,Brave,Monsters Inc.',
  'a DreamWorks film': 'Shrek,Madagascar,Kung Fu Panda,How to Train Your Dragon,Bee Movie,Megamind,Shark Tale,Trolls,The Boss Baby',
  'a hand-drawn Disney film': 'Bambi,Pinocchio,Dumbo,Aladdin,The Lion King,Cinderella,Peter Pan,Mulan,Hercules,Tarzan',
  'a Studio Ghibli film': 'Spirited Away,My Neighbor Totoro,Ponyo,Princess Mononoke,Howl\\u0027s Moving Castle,Kiki\\u0027s Delivery Service' }],
['screen', 2, { 'a Marvel hero': 'Iron Man,Thor,Hulk,Black Widow,Doctor Strange,Ant-Man,Hawkeye,Captain America,Wolverine,Daredevil',
  'a DC hero': 'Batman,Superman,Wonder Woman,Aquaman,Green Lantern,Cyborg,Supergirl,Shazam,Nightwing',
  'a villain': 'the Joker,Thanos,Lex Luthor,Loki,Green Goblin,Darkseid,Bane,Ultron,the Riddler' }],
['history', 2, { 'a US president': 'Abraham Lincoln,George Washington,John F. Kennedy,Thomas Jefferson,Theodore Roosevelt,Ronald Reagan,Harry Truman,Dwight Eisenhower,Ulysses S. Grant',
  'a pharaoh': 'Tutankhamun,Ramses II,Khufu,Hatshepsut,Akhenaten,Thutmose III,Seti I,Khafre,Djoser',
  'a Roman emperor': 'Augustus,Nero,Hadrian,Marcus Aurelius,Trajan,Caligula,Constantine,Vespasian,Titus',
  'an Ottoman sultan': 'Suleiman the Magnificent,Mehmed II,Selim I,Abdulhamid II,Murad IV,Bayezid I,Osman I',
  'a British prime minister': 'Winston Churchill,Margaret Thatcher,Tony Blair,Clement Attlee,Benjamin Disraeli,David Cameron,William Gladstone' }],
['history', 3, { 'a battle': 'Waterloo,Hastings,Hattin,Yarmouk,Stalingrad,Gettysburg,Agincourt,Marathon,Trafalgar,Ain Jalut',
  'a treaty': 'Versailles,Westphalia,Tordesillas,Lausanne,Utrecht,Maastricht,Hudaybiyyah',
  'an ancient city': 'Babylon,Troy,Carthage,Nineveh,Pompeii,Memphis,Ur,Persepolis,Knossos',
  'a Greek philosopher': 'Socrates,Plato,Aristotle,Diogenes,Epicurus,Heraclitus,Zeno' }],
['arabia', 1, { 'a city in Saudi Arabia': 'Riyadh,Jeddah,Makkah,Madinah,Dammam,Taif,Abha,Tabuk,Hail,Jazan,Najran,Yanbu,Buraydah,Khobar',
  'a city in Egypt': 'Cairo,Alexandria,Luxor,Aswan,Giza,Port Said,Suez,Hurghada,Mansoura',
  'a city in Morocco': 'Casablanca,Rabat,Marrakesh,Fes,Tangier,Agadir,Meknes,Essaouira,Chefchaouen',
  'a city in the UAE': 'Dubai,Abu Dhabi,Sharjah,Ajman,Fujairah,Al Ain,Ras Al Khaimah',
  'a city in Iraq': 'Baghdad,Basra,Mosul,Erbil,Karbala,Najaf,Kirkuk' }],
['arabia', 2, { 'a surah of the Quran': 'Al-Baqarah,Yasin,Al-Kahf,Maryam,Ar-Rahman,Al-Mulk,Al-Ikhlas,Al-Falaq,Yusuf,An-Nur',
  'a Hijri month': 'Muharram,Safar,Rajab,Shaban,Ramadan,Shawwal,Dhul-Qadah,Dhul-Hijjah',
  'an Arab scholar or traveller': 'Ibn Battuta,Ibn Khaldun,Al-Kindi,Ibn al-Haytham,Ibn Rushd,Al-Idrisi,Ibn al-Nafis',
  'an Arab poet': 'Al-Mutanabbi,Ahmed Shawqi,Imru\\u0027 al-Qais,Nizar Qabbani,Mahmoud Darwish,Antarah,Al-Khansa,Hafez Ibrahim' }],
['arabia', 2, { 'a Saudi dish': 'kabsa,jareesh,saleeg,mathlootha,margoog,hininy,qursan',
  'a Levantine dish': 'tabbouleh,fattoush,maqluba,kibbeh,musakhan,labneh,manakish,mujaddara',
  'a North African dish': 'couscous,tagine,pastilla,harira,brik,shakshouka,chakhchoukha,rfissa',
  'an Egyptian dish': 'koshari,ful medames,molokhia,taameya,hawawshi,feteer' }],
['brain', 1, { 'a prime number': '2,3,5,7,11,13,17,19,23,29,31,37,41,43,47,53,59,61',
  'a square number': '4,9,16,25,36,49,64,81,100,121,144,169,196',
  'neither prime nor square': '6,10,12,15,18,21,24,27,33,35,39,45,51,55,57' }]
];

/* RANKS: [topic, level, ask for the smallest, ask for the largest, how far
   apart two answers must be (as a ratio if under 1.0 is not enough: 'x1.3',
   else a plain difference), items name=number]. */
const RANKS = [
['history', 2, 'Which happened first?', 'Which happened last?', 6, `The Great Pyramid is built=-2560;Rome is founded, says the legend=-753;Alexander the Great dies=-323;Julius Caesar is killed=-44;Vesuvius buries Pompeii=79;The Western Roman Empire falls=476;The Hijra to Madinah=622;Baghdad is founded=762;The Battle of Hastings=1066;Saladin takes Jerusalem=1187;The Magna Carta=1215;The Mongols take Baghdad=1258;The Black Death reaches Europe=1347;The Ottomans take Constantinople=1453;Columbus reaches the Americas=1492;The Taj Mahal is begun=1632;The Great Fire of London=1666;The first Saudi state begins=1727;The US declares independence=1776;The French Revolution begins=1789;The Battle of Waterloo=1815;The Suez Canal opens=1869;The telephone is patented=1876;The Eiffel Tower opens=1889;The Wright brothers fly=1903;The Titanic sinks=1912;World War I ends=1918;Saudi Arabia is founded=1932;World War II ends=1945;Everest is climbed=1953;The Moon landing=1969;The UAE is founded=1971;The Berlin Wall falls=1989;The first text message=1992;Euro notes arrive=2002;The first iPhone=2007;The Burj Khalifa opens=2010;The Riyadh Metro opens=2024`],
['screen', 2, 'Which film came out first?', 'Which film came out last?', 4, `Snow White=1937;The Wizard of Oz=1939;Bambi=1942;The Jungle Book (cartoon)=1967;Jaws=1975;Star Wars=1977;E.T.=1982;Back to the Future=1985;Home Alone=1990;Jurassic Park=1993;The Lion King (cartoon)=1994;Toy Story=1995;Titanic=1997;The Matrix=1999;Shrek=2001;Finding Nemo=2003;The Incredibles=2004;Cars=2006;Ratatouille=2007;Iron Man=2008;Avatar=2009;Inception=2010;Frozen=2013;Interstellar=2014;Inside Out=2015;Moana=2016;Coco=2017;Black Panther=2018;Encanto=2021;Barbie=2023;Inside Out 2=2024`],
['world', 2, 'Which mountain is the lowest?', 'Which mountain is the highest?', 400, `Everest=8849;K2=8611;Aconcagua=6961;Denali=6190;Kilimanjaro=5895;Elbrus=5642;Ararat=5137;Mont Blanc=4806;Toubkal=4167;Fuji=3776;Etna=3400;Olympus=2918;Vesuvius=1281;Ben Nevis=1345;Matterhorn=4478;Table Mountain=1085`],
['world', 3, 'Which river is the shortest?', 'Which river is the longest?', 'x1.3', `Nile=6650;Yangtze=6300;Congo=4700;Niger=4180;Volga=3530;Danube=2850;Euphrates=2800;Tigris=1850;Rhine=1230;Seine=777;Thames=346;Jordan=251`],
['animals', 2, 'Which animal is usually the lightest?', 'Which animal is usually the heaviest?', 'x2', `mouse=0.02;hamster=0.12;squirrel=0.4;hedgehog=0.9;cat=4.5;fox=8;beaver=20;wolf=40;chimpanzee=50;ostrich=120;lion=190;polar bear=450;camel=600;giraffe=1100;hippo=2000;African elephant=6000;blue whale=140000`],
['animals', 3, 'Which animal usually lives the shortest?', 'Which animal can live the longest?', 'x2', `mayfly=0.01;mouse=2;rabbit=9;dog=13;lion=20;horse=30;chimpanzee=50;elephant=70;giant tortoise=150;Greenland shark=300`],
['science', 2, 'Which is closest to the Sun?', 'Which is farthest from the Sun?', 0, `Mercury=0.4;Venus=0.7;Earth=1;Mars=1.5;Jupiter=5.2;Saturn=9.6;Uranus=19;Neptune=30;Pluto=39`],
['science', 3, 'Which is the smallest?', 'Which is the largest?', 'x2.5', `an atom=0.0000001;a virus=0.0001;a bacterium=0.002;a red blood cell=0.007;a grain of sand=0.5;a pea=8;a golf ball=43;a football=220;a car=4500;a blue whale=27000;the Moon=3474000000;the Earth=12742000000;Jupiter=139820000000;the Sun=1391000000000`],
['science', 3, 'Which was invented first?', 'Which was invented last?', 12, `paper=105;printing with movable type in Europe=1440;the telescope=1608;the steam engine of Watt=1769;the first battery=1800;photography=1826;the telephone=1876;the X-ray picture=1895;the aeroplane=1903;the television=1927;the microwave oven=1946;the laser=1960;the mobile phone call=1973;the World Wide Web=1989;the smartphone with an app store=2008`],
['sport', 3, 'Which has the fewest players per team on the field?', 'Which has the most players per team on the field?', 0, `beach volleyball=2;basketball=5;volleyball=6;handball=7;baseball=9;football=11;rugby union=15`],
['sport', 3, 'Which Summer Olympics came first?', 'Which Summer Olympics came last?', 0, `Athens (the first)=1896;Tokyo (the first time there)=1964;Mexico City=1968;Munich=1972;Montreal=1976;Moscow=1980;Seoul=1988;Barcelona=1992;Atlanta=1996;Sydney=2000;Beijing=2008;Rio de Janeiro=2016;Paris (the third time there)=2024`],
['arts', 3, 'Who was born first?', 'Who was born last?', 25, `Homer, says tradition=-800;Dante=1265;Leonardo da Vinci=1452;William Shakespeare=1564;Rembrandt=1606;Bach=1685;Mozart=1756;Jane Austen=1775;Charles Dickens=1812;Vincent van Gogh=1853;Pablo Picasso=1881;Umm Kulthum=1904;Elvis Presley=1935;Michael Jackson=1958;Adele=1988;Billie Eilish=2001`],
['arabia', 2, 'Which month comes first in the Hijri year?', 'Which month comes last in the Hijri year?', 0, `Muharram=1;Safar=2;Rabi al-Awwal=3;Rabi al-Thani=4;Jumada al-Ula=5;Jumada al-Akhirah=6;Rajab=7;Shaban=8;Ramadan=9;Shawwal=10;Dhul-Qadah=11;Dhul-Hijjah=12`],
['arabia', 3, 'Which Arab country is the smallest by area?', 'Which Arab country is the largest by area?', 'x1.3', `Bahrain=0.8;Qatar=11.6;Kuwait=17.8;Lebanon=10.5;the UAE=84;Jordan=89;Tunisia=164;Syria=185;Oman=310;Iraq=438;Morocco=447;Yemen=528;Egypt=1002;Libya=1760;Sudan=1861;Saudi Arabia=2150;Algeria=2382`],
['food', 3, 'Which usually has the least sugar?', 'Which usually has the most sugar?', 'x2', `cucumber=1.7;carrot=4.7;orange=9.4;grapes=16;dates=63;white sugar=100`],
['food', 3, 'Which chilli or pepper is the mildest?', 'Which chilli or pepper is the hottest?', 'x2.5', `bell pepper=1;jalapeno=5000;cayenne=40000;habanero=200000;ghost pepper=1000000;Carolina Reaper=2600000`]
];

/* Words for the scrambles, by level. */
const WORDS = [
  'APPLE,BEACH,BREAD,CHAIR,CLOUD,DREAM,EARTH,GRAPE,HOUSE,LEMON,MUSIC,NIGHT,OCEAN,PIZZA,RIVER,SMILE,TABLE,TIGER,TRAIN,WATER,ZEBRA,HONEY,CAMEL,PIANO,ROBOT,SUGAR,MOUSE,HORSE,PLANT,LIGHT',
  'BRIDGE,BUTTER,CASTLE,CIRCLE,DESERT,DOCTOR,DRAGON,FAMILY,FLOWER,FOREST,GARDEN,GUITAR,ISLAND,JUNGLE,KITTEN,MARKET,MIRROR,ORANGE,PENCIL,PLANET,ROCKET,SCHOOL,SILVER,SUMMER,TEMPLE,WINDOW,WINTER,YELLOW,FALCON,SPIDER',
  'ALPHABET,AIRPLANE,BIRTHDAY,CALENDAR,CHAMPION,DINOSAUR,DISTANCE,ELEPHANT,FOOTBALL,HOSPITAL,KEYBOARD,LANGUAGE,MOUNTAIN,NOTEBOOK,PRINCESS,SANDWICH,SHOULDER,SUNLIGHT,TREASURE,UMBRELLA,UNIVERSE,VACATION,VOLCANIC,COMPUTER,DIAMONDS,MIDNIGHT,ORCHESTRA,ADVENTURE,TELESCOPE,CHOCOLATE'
].map(s => s.split(','));

/* ---------------------------------------------------------------- engine */
const rnd = n => Math.floor(Math.random() * n);
const any = a => a[rnd(a.length)];
const mix = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = rnd(i + 1); const t = b[i]; b[i] = b[j]; b[j] = t; } return b; };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const flag = cc => String.fromCodePoint(...[...cc].map(c => 0x1F1E6 + c.charCodeAt(0) - 65));
/* A question's key: 24 bits as four characters, so a phone can keep and send
   thousands of them. */
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function keyOf(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 13;
  h = h & 0xffffff;
  return B64[h >>> 18] + B64[(h >>> 12) & 63] + B64[(h >>> 6) & 63] + B64[h & 63];
}
/* An item: {k key, t topic, l level, f fact (two sides of one fact share it),
   src where it is from, make() -> {q, right, wrong: [3]}}. */
const bank = [];
const add = (t, l, f, src, id, make) => bank.push({ k: keyOf(t + '|' + id), t, l, f: t + f, src, make });

Object.keys(Q).forEach(t => Q[t].trim().split('\n').forEach(line => {
  const p = line.split('|');
  add(t, Number(p[0]), 'q' + p[1], 'q', p[1], () => ({ q: p[1], right: p[2], wrong: p.slice(3) }));
}));
/* Three wrong answers from a list: near ones first where there is a group. */
function others(list, right, near) {
  const uniq = [...new Set(list)].filter(x => x !== right);
  const a = near ? mix([...new Set(near)].filter(x => x !== right)).slice(0, 3) : [];
  const rest = mix(uniq.filter(x => !a.includes(x)));
  while (a.length < 3 && rest.length) a.push(rest.pop());
  return a;
}
const lands = LAND.trim().split('\n').map((s, i) => { const p = s.split('|'); return { cc: p[0], n: p[1], cap: p[2], on: p[3], area: Number(p[4]) || 0, l: i < 45 ? 1 : i < 95 ? 2 : 3 }; });
const CONT = ['Africa', 'Asia', 'Europe', 'North America', 'South America', 'Oceania'];
lands.forEach(c => {
  const near = f => c.l === 1 ? lands.filter(x => x.l === 1 && f(x)).map(f) : lands.filter(x => x.on === c.on && f(x)).map(f);
  const same = c.cap === c.n || c.cap.replace(' City', '') === c.n;
  if (c.cap && !same) {
    add('world', c.l, 'land' + c.n, 'cap', 'cap|' + c.n, () => ({ q: 'What is the capital of ' + c.n + '?', right: c.cap, wrong: others(lands.map(x => x.cap).filter(Boolean), c.cap, near(x => x.cap)) }));
    add('world', c.l, 'land' + c.n, 'cap2', 'cap2|' + c.n, () => ({ q: c.cap + ' is the capital of which country?', right: c.n, wrong: others(lands.map(x => x.n), c.n, near(x => x.n)) }));
  }
  add('world', c.l, 'land' + c.n, 'flag', 'flag|' + c.n, () => ({ q: 'Whose flag is this? ' + flag(c.cc), right: c.n, wrong: others(lands.map(x => x.n), c.n, near(x => x.n)) }));
  if (c.on) add('world', Math.max(1, c.l - (c.l === 3 ? 1 : 0)), 'land' + c.n, 'cont', 'cont|' + c.n, () => ({ q: 'On which continent is ' + c.n + '?', right: c.on, wrong: others(CONT, c.on) }));
});
/* Flags people cannot tell apart are not wrong answers for each other. */
const TWINS = [['Romania', 'Chad'], ['Monaco', 'Indonesia', 'Poland'], ['Ireland', 'Ivory Coast'], ['Netherlands', 'Luxembourg'], ['Australia', 'New Zealand'], ['Senegal', 'Mali', 'Guinea'], ['Slovenia', 'Slovakia', 'Russia'], ['Norway', 'Iceland']];
bank.filter(b => b.src === 'flag').forEach(b => {
  const make = b.make;
  b.make = () => { for (let i = 0; i < 40; i++) { const m = make(); if (!TWINS.some(tw => tw.includes(m.right) && m.wrong.some(w => tw.includes(w)))) return m; } return make(); };
});
const yearsNear = y => { const o = new Set(); const step = y > 1900 ? 12 : y > 1400 ? 60 : 150; while (o.size < 3) { const d = (1 + rnd(step)) * (rnd(2) ? 1 : -1); const v = y + d; if (v > 0 && v < 2026 && Math.abs(d) > 1) o.add(String(v)); } return [...o]; };
PAIRS.forEach(([t, id, askA, askB, e, m, rows]) => {
  const R = rows.trim().split(';').filter(Boolean).map(s => { const i = s.lastIndexOf('='); return [s.slice(0, i), s.slice(i + 1)]; });
  const L = i => i < e ? 1 : i < m ? 2 : 3;
  const bs = R.map(r => r[1]);
  R.forEach((r, i) => {
    /* Easy facts get easy company, so a child is not offered "Palikir". */
    const near = id === 'group' ? (i < e ? R.slice(0, e) : R.slice(e)).map(x => x[1]) : L(i) === 1 && e >= 5 ? R.slice(0, e).map(x => x[1]) : null;
    add(t, L(i), id + r[0], id, id + '|' + r[0], () => ({ q: cap(askA.replace('{}', r[0])), right: r[1], wrong: id === 'when' ? yearsNear(Number(r[1])) : others(bs, r[1], near) }));
    if (askB && bs.filter(b => b === r[1]).length === 1) add(t, L(i), id + r[0], id + '2', id + '2|' + r[0], () => ({ q: askB.replace('{}', r[1]), right: r[0], wrong: others(R.map(x => x[0]), r[0], near ? R.slice(0, e).map(x => x[0]) : null) }));
  });
});
SPELL.trim().split('\n').forEach((s, i) => { const p = s.split(','); add('brain', i < 12 ? 2 : i < 28 ? 2 : 3, 'sp' + p[0], 'spell', 'spell|' + p[0], () => ({ q: 'Which one is spelled right?', right: p[0], wrong: p.slice(1, 4) })); });

/* The endless ones: each call makes a new question, or null to try again. */
const makers = [];
SETS.forEach(([t, l, fam], fi) => {
  const names = Object.keys(fam), of = {};
  names.forEach(n => { of[n] = fam[n].replace(/\\u0027/g, "'").split(','); });
  makers.push({ t, l, make() {
    const n = any(names), not = rnd(2) === 0;
    const out = names.filter(x => x !== n);
    let right, wrong;
    if (not) { right = any(of[any(out)]); wrong = mix(of[n]).slice(0, 3); }
    else { right = any(of[n]); wrong = mix([...new Set(out.flatMap(x => of[x]))]).slice(0, 3); }
    const q = n.startsWith('neither') ? (not ? 'Which of these is prime or square?' : 'Which of these is neither prime nor square?')
      : n.startsWith('in ') ? (not ? 'Which country is NOT ' + n + '?' : 'Which country is ' + n + '?')
      : (not ? 'Which one is NOT ' + n + '?' : 'Which of these is ' + n + '?');
    return { q, right, wrong, id: 's' + fi + n + not };
  } });
});
RANKS.forEach(([t, l, lo, hi, gap, rows], ri) => makers.push({ t, l, rank: ri, make() { return rankOf(rows.split(';').map(s => { const i = s.lastIndexOf('='); return [s.slice(0, i), Number(s.slice(i + 1))]; }), lo, hi, gap, 'r' + ri); } }));
makers.push({ t: 'world', l: 2, make() { return rankOf(lands.filter(c => c.area && c.l < 3).map(c => [c.n, c.area]), 'Which country is the smallest by area?', 'Which country is the largest by area?', 'x1.4', 'area'); } });
function rankOf(rows, lo, hi, gap, id) {
  const four = mix(rows).slice(0, 4).sort((a, b) => a[1] - b[1]);
  if (four.length < 4) return null;
  const top = rnd(2) === 0;
  const [a, b] = top ? [four[2], four[3]] : [four[0], four[1]];
  const far = typeof gap === 'string' ? b[1] >= a[1] * Number(gap.slice(1)) : b[1] - a[1] > gap;
  if (!far) return null;
  const right = top ? four[3][0] : four[0][0];
  return { q: top ? hi : lo, right, wrong: four.map(x => x[0]).filter(x => x !== right), id: id + top };
}
const nums = (right, spread) => { const o = new Set(); while (o.size < 3) { const v = right + (1 + rnd(spread)) * (rnd(2) ? 1 : -1); if (v >= 0 && v !== right) o.add(String(v)); } return [...o]; };
makers.push({ t: 'brain', l: 0, make(lv) {
  const kind = rnd(4);
  if (kind === 0) {
    const a = lv === 1 ? 2 + rnd(8) : lv === 2 ? 6 + rnd(14) : 12 + rnd(28), b = lv === 1 ? 2 + rnd(8) : lv === 2 ? 3 + rnd(9) : 6 + rnd(13);
    return { q: 'What is ' + a + ' \u00D7 ' + b + '?', right: String(a * b), wrong: nums(a * b, 4 + a), id: 'm' };
  }
  if (kind === 1) {
    const top = lv === 1 ? 20 : lv === 2 ? 90 : 400, a = 5 + rnd(top), b = 3 + rnd(top), c = 1 + rnd(Math.min(a + b - 1, top));
    return { q: 'What is ' + a + ' + ' + b + ' \u2212 ' + c + '?', right: String(a + b - c), wrong: nums(a + b - c, 11), id: 'm' };
  }
  if (kind === 2) {
    const s = 1 + rnd(9), d = 2 + rnd(lv * 4), mul = lv > 1 && rnd(2), r = mul ? 2 + rnd(2) : 0, seq = [s];
    for (let i = 0; i < 4; i++) seq.push(mul ? seq[i] * r : seq[i] + d + (lv === 3 ? i : 0));
    return { q: 'What comes next: ' + seq.slice(0, 4).join(', ') + ', ...?', right: String(seq[4]), wrong: nums(seq[4], 3 + d), id: 'm' };
  }
  const p = any(lv === 1 ? [50, 10] : lv === 2 ? [25, 20, 50, 10] : [15, 75, 30, 5]), n = 20 * (1 + rnd(lv * 12));
  return { q: 'What is ' + p + '% of ' + n + '?', right: String(n * p / 100), wrong: nums(n * p / 100, 9), id: 'm' };
} });
makers.push({ t: 'brain', l: 0, make(lv) {
  const list = WORDS[lv - 1], w = any(list);
  const s = mix([...w]).join('');
  if (s === w) return null;
  return { q: 'Unscramble: ' + s, right: cap(w.toLowerCase()), wrong: mix(list.filter(x => x !== w && [...x].sort().join() !== [...w].sort().join())).slice(0, 3).map(x => cap(x.toLowerCase())), id: 'w' };
} });

const finish = (x, m, it) => {
  const opts = mix([m.right].concat(m.wrong)).map(s => cap(String(s)));
  const c = opts.indexOf(cap(String(m.right)));
  /* Two wrong ones for 50:50. */
  const h = mix([0, 1, 2, 3].filter(i => i !== c)).slice(0, 2);
  return { q: m.q, a: opts, c, h, t: it.t, l: x.l, k: x.k, e: x.e, f: x.f };
};
/* The next question. o: {topics: ids (empty = all), level 0 mixed / 1 / 2 / 3,
   seen: Set of keys nobody may get again, used: Set of facts of this game,
   last: the topic just asked}. */
function pick(o) {
  let ids = (o.topics && o.topics.length ? o.topics : TOPICS.map(t => t.id)).filter(id => TOPICS.some(t => t.id === id));
  if (!ids.length) ids = TOPICS.map(t => t.id);
  const order = mix(ids.length > 1 ? ids.filter(t => t !== o.last) : ids).concat(ids.includes(o.last) && ids.length > 1 ? [o.last] : []);
  const seen = o.seen || new Set(), used = o.used || new Set(), lv = o.level || 0;
  const free = (t, any) => bank.filter(b => b.t === t && !seen.has(b.k) && !used.has(b.f) && (any || !lv || b.l === lv));
  const endless = t => {
    const L = lv || 1 + rnd(3);
    let ms = makers.filter(m => m.t === t && (!m.l || !lv || m.l === lv));
    if (!ms.length) ms = makers.filter(m => m.t === t);
    for (let i = 0; i < 400 && ms.length; i++) {
      if (i === 150) ms = makers.filter(m => m.t === t);
      const it = any(ms), m = it.make(L);
      if (!m || new Set([m.right].concat(m.wrong)).size < 4) continue;
      const k = keyOf(m.id + m.q + [m.right].concat(m.wrong).sort().join('|'));
      if (seen.has(k) || used.has('e' + k)) continue;
      return finish({ k, l: it.l || L, e: 1, f: 'e' + k }, m, it);
    }
    return null;
  };
  const fromBank = list => {
    /* By kind first, or the long tables (capitals, flags) would be all you get. */
    const by = {}; list.forEach(b => { (by[b.src] = by[b.src] || []).push(b); });
    const keys = Object.keys(by), w = keys.map(k => (k === 'q' ? 2.2 : 1) * Math.sqrt(by[k].length));
    let r = Math.random() * w.reduce((a, b) => a + b, 0), i = 0;
    while (i < keys.length - 1 && (r -= w[i]) > 0) i++;
    const b = any(by[keys[i]]);
    return finish({ k: b.k, l: b.l, e: 0, f: b.f }, b.make(), b);
  };
  for (const t of order) {
    const list = free(t);
    if (list.length && Math.random() > 0.18) return fromBank(list);
    const e = endless(t);
    if (e) return e;
    if (list.length) return fromBank(list);
  }
  for (const t of order) { const list = free(t, true); if (list.length) return fromBank(list); }
  return endless('brain') || endless('world');
}
/* How many written and table questions these topics still hold for you. */
function left(seen, topics, level) {
  const s = new Set(topics && topics.length ? topics : TOPICS.map(t => t.id));
  let n = 0;
  bank.forEach(b => { if (s.has(b.t) && (!level || b.l === level) && !seen.has(b.k)) n++; });
  return n;
}
const T = { topics: TOPICS, pick, left, keyOf, bank, makers };
if (typeof window !== 'undefined') window.GirGirTrivia = T;
if (typeof module !== 'undefined' && module.exports) module.exports = T;
})();
