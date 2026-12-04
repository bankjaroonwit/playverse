import type { Word } from './words';

/**
 * Draw & Guess word pack v2 (added after the Stage 3 play-test: "not enough words").
 * Compact "id|th|en" entries, grouped by level. Drawable and family friendly (D-011).
 */
const EASY = `
puppy|ลูกหมา|Puppy
duck|เป็ด|Duck
pig|หมู|Pig
cow|วัว|Cow
horse|ม้า|Horse
sheep|แกะ|Sheep
mouse|หนู|Mouse
bird|นก|Bird
bee|ผึ้ง|Bee
ant|มด|Ant
snail|หอยทาก|Snail
frog|กบ|Frog
lion|สิงโต|Lion
tiger|เสือ|Tiger
monkey|ลิง|Monkey
bear|หมี|Bear
whale|ปลาวาฬ|Whale
apple|แอปเปิล|Apple
grapes|องุ่น|Grapes
strawberry|สตรอว์เบอร์รี|Strawberry
cherry|เชอร์รี|Cherry
carrot|แครอท|Carrot
corn|ข้าวโพด|Corn
mango|มะม่วง|Mango
orange|ส้ม|Orange
lollipop|อมยิ้ม|Lollipop
cookie|คุกกี้|Cookie
fries|เฟรนช์ฟรายส์|French fries
sushi|ซูชิ|Sushi
candy|ลูกอม|Candy
milk|นม|Milk
coffee|กาแฟ|Coffee
sun|ดวงอาทิตย์|Sun
star|ดาว|Star
cloud|เมฆ|Cloud
rain|ฝนตก|Rain
snow|หิมะ|Snow
tree|ต้นไม้|Tree
flower|ดอกไม้|Flower
leaf|ใบไม้|Leaf
mountain|ภูเขา|Mountain
sea|ทะเล|Sea
car|รถยนต์|Car
bus|รถเมล์|Bus
boat|เรือ|Boat
truck|รถบรรทุก|Truck
motorbike|มอเตอร์ไซค์|Motorbike
ball|ลูกบอล|Ball
book|หนังสือ|Book
pencil|ดินสอ|Pencil
phone|โทรศัพท์|Phone
tv|ทีวี|TV
door|ประตู|Door
window|หน้าต่าง|Window
bed|เตียง|Bed
table|โต๊ะ|Table
cup|แก้วน้ำ|Cup
spoon|ช้อน|Spoon
fork|ส้อม|Fork
bag|กระเป๋า|Bag
shirt|เสื้อ|Shirt
pants|กางเกง|Pants
sock|ถุงเท้า|Sock
ring|แหวน|Ring
crown|มงกุฎ|Crown
heart|หัวใจ|Heart
smile|ยิ้ม|Smile
eye|ตา|Eye
nose|จมูก|Nose
ear|หู|Ear
hand|มือ|Hand
foot|เท้า|Foot
tooth|ฟัน|Tooth
gift|กล่องของขวัญ|Gift box
flag|ธง|Flag
drum|กลอง|Drum
bell|กระดิ่ง|Bell
lamp|โคมไฟ|Lamp
broom|ไม้กวาด|Broom
ladder|บันได|Ladder
star-fish|ปลาดาว|Starfish
mushroom|เห็ด|Mushroom
cactus|กระบองเพชร|Cactus
fire|ไฟ|Fire
baby|เด็กทารก|Baby
king|พระราชา|King
clown|ตัวตลก|Clown
cat-sleep|แมวนอน|Sleeping cat
jump|กระโดด|Jumping
run|วิ่ง|Running
cry|ร้องไห้|Crying
laugh|หัวเราะ|Laughing
eat|กินข้าว|Eating
ghost-house|บ้านผีสิง|Haunted house
football|ฟุตบอล|Football
basketball|บาสเกตบอล|Basketball
swing|ชิงช้า|Swing
slide|สไลเดอร์|Slide
sandcastle|ปราสาททราย|Sandcastle
pumpkin|ฟักทอง|Pumpkin
goat|แพะ|Goat
bee-hive|รังผึ้ง|Beehive
ladybug|เต่าทอง|Ladybug
worm|หนอน|Worm
parrot|นกแก้ว|Parrot
dolphin|ปลาโลมา|Dolphin
bunny-ears|หูกระต่าย|Bunny ears
fox|สุนัขจิ้งจอก|Fox
deer|กวาง|Deer
hippo|ฮิปโป|Hippo
rhino|แรด|Rhino
gorilla|กอริลลา|Gorilla
lemon|มะนาว|Lemon
peach|ลูกพีช|Peach
pear|ลูกแพร์|Pear
avocado|อะโวคาโด|Avocado
tomato|มะเขือเทศ|Tomato
onion|หัวหอม|Onion
garlic|กระเทียม|Garlic
chili|พริก|Chili
broccoli|บรอกโคลี|Broccoli
cucumber|แตงกวา|Cucumber
potato|มันฝรั่ง|Potato
cheese|ชีส|Cheese
pancake|แพนเค้ก|Pancake
cupcake|คัพเค้ก|Cupcake
rice-bowl|ข้าวสวย|Bowl of rice
dumpling|เกี๊ยว|Dumpling
taco|ทาโก้|Taco
soup|ซุป|Soup
teapot|กาน้ำชา|Teapot
kettle|กาต้มน้ำ|Kettle
bottle|ขวด|Bottle
plate|จาน|Plate
knife|มีด|Knife
chopsticks|ตะเกียบ|Chopsticks
pot|หม้อ|Pot
toaster|เครื่องปิ้งขนมปัง|Toaster
bucket|ถัง|Bucket
comb|หวี|Comb
towel|ผ้าเช็ดตัว|Towel
soap|สบู่|Soap
toilet|ชักโครก|Toilet
bathtub|อ่างอาบน้ำ|Bathtub
fence|รั้ว|Fence
mailbox|ตู้ไปรษณีย์|Mailbox
envelope|ซองจดหมาย|Envelope
stamp|แสตมป์|Stamp
book-shelf|ชั้นหนังสือ|Bookshelf
backpack|กระเป๋าเป้|Backpack
wallet|กระเป๋าสตางค์|Wallet
watch|นาฬิกาข้อมือ|Wristwatch
necklace|สร้อยคอ|Necklace
earrings|ต่างหู|Earrings
lipstick|ลิปสติก|Lipstick
dress|ชุดกระโปรง|Dress
skirt|กระโปรง|Skirt
jacket|เสื้อแจ็กเก็ต|Jacket
scarf|ผ้าพันคอ|Scarf
gloves|ถุงมือ|Gloves
boots|รองเท้าบูท|Boots
cap|หมวกแก๊ป|Cap
tie|เนกไท|Necktie
button|กระดุม|Button
zipper|ซิป|Zipper
ruler|ไม้บรรทัด|Ruler
eraser|ยางลบ|Eraser
notebook|สมุด|Notebook
calculator|เครื่องคิดเลข|Calculator
dice|ลูกเต๋า|Dice
teddy-bear|ตุ๊กตาหมี|Teddy bear
yoyo|โยโย่|Yo-yo
puzzle|จิ๊กซอว์|Jigsaw puzzle
domino|โดมิโน|Domino
paper-plane|เครื่องบินกระดาษ|Paper plane
bubble|ฟองสบู่|Bubbles
sun-glasses|แว่นกันแดด|Sunglasses
hammer|ค้อน|Hammer
saw|เลื่อย|Saw
screw|ตะปูควง|Screw
nail|ตะปู|Nail
shovel|พลั่ว|Shovel
wheel|ล้อ|Wheel
taxi|แท็กซี่|Taxi
tuk-tuk|รถตุ๊กตุ๊ก|Tuk-tuk
scooter|สกูตเตอร์|Scooter
sailboat|เรือใบ|Sailboat
canoe|เรือแคนู|Canoe
traffic-light|ไฟจราจร|Traffic light
road|ถนน|Road
gas-station|ปั๊มน้ำมัน|Gas station
tent-camp|กองไฟ|Campfire
bamboo|ต้นไผ่|Bamboo
rose|ดอกกุหลาบ|Rose
sunflower|ดอกทานตะวัน|Sunflower
lotus|ดอกบัว|Lotus
river|แม่น้ำ|River
wave|คลื่น|Wave
beach|ชายหาด|Beach
snowflake|เกล็ดหิมะ|Snowflake
earth|โลก|Planet Earth
planet-ring|ดาวเสาร์|Saturn
comet|ดาวหาง|Comet
sleepy|ง่วงนอน|Sleepy
angry|โกรธ|Angry
surprised|ตกใจ|Surprised
love|ความรัก|Love
hug|กอด|Hug
wave-hand|โบกมือ|Waving
clap|ปรบมือ|Clapping
kick|เตะ|Kick
`;

const HARD = `
kangaroo|จิงโจ้|Kangaroo
peacock|นกยูง|Peacock
jellyfish|แมงกะพรุน|Jellyfish
seahorse|ม้าน้ำ|Seahorse
squirrel|กระรอก|Squirrel
hedgehog|เม่น|Hedgehog
flamingo|นกฟลามิงโก|Flamingo
bat|ค้างคาว|Bat
camel|อูฐ|Camel
koala|โคอาลา|Koala
panda|แพนด้า|Panda
unicorn|ยูนิคอร์น|Unicorn
dragon|มังกร|Dragon
alien|มนุษย์ต่างดาว|Alien
vampire|แวมไพร์|Vampire
wizard|พ่อมด|Wizard
superhero|ซูเปอร์ฮีโร่|Superhero
ninja|นินจา|Ninja
doctor|หมอ|Doctor
firefighter|นักดับเพลิง|Firefighter
police|ตำรวจ|Police officer
teacher|ครู|Teacher
farmer|ชาวนา|Farmer
helicopter|เฮลิคอปเตอร์|Helicopter
submarine|เรือดำน้ำ|Submarine
tractor|รถไถ|Tractor
ambulance|รถพยาบาล|Ambulance
skateboard|สเก็ตบอร์ด|Skateboard
roller-coaster|รถไฟเหาะ|Roller coaster
ferris-wheel|ชิงช้าสวรรค์|Ferris wheel
hot-air-balloon|บอลลูน|Hot-air balloon
spaceship|ยานอวกาศ|Spaceship
satellite|ดาวเทียม|Satellite
microscope|กล้องจุลทรรศน์|Microscope
telescope|กล้องโทรทรรศน์|Telescope
magnet|แม่เหล็ก|Magnet
hourglass|นาฬิกาทราย|Hourglass
treasure|หีบสมบัติ|Treasure chest
map|แผนที่|Map
compass|เข็มทิศ|Compass
trophy|ถ้วยรางวัล|Trophy
medal|เหรียญรางวัล|Medal
microphone|ไมโครโฟน|Microphone
headphones|หูฟัง|Headphones
computer|คอมพิวเตอร์|Computer
battery|แบตเตอรี่|Battery
light-switch|สวิตช์ไฟ|Light switch
fan|พัดลม|Electric fan
fridge|ตู้เย็น|Fridge
washing-machine|เครื่องซักผ้า|Washing machine
sofa|โซฟา|Sofa
mirror|กระจก|Mirror
pillow|หมอน|Pillow
crayon|สีเทียน|Crayon
paintbrush|พู่กัน|Paintbrush
tornado|พายุทอร์นาโด|Tornado
thunder|ฟ้าผ่า|Lightning
earthquake|แผ่นดินไหว|Earthquake
desert|ทะเลทราย|Desert
jungle|ป่าดิบ|Jungle
cave|ถ้ำ|Cave
temple|วัด|Temple
pyramid|พีระมิด|Pyramid
eiffel|หอไอเฟล|Eiffel Tower
statue|รูปปั้น|Statue
fountain|น้ำพุ|Fountain
zoo|สวนสัตว์|Zoo
hospital|โรงพยาบาล|Hospital
school|โรงเรียน|School
market|ตลาด|Market
birthday|วันเกิด|Birthday party
wedding|งานแต่งงาน|Wedding
songkran|สงกรานต์|Songkran
loy-krathong|ลอยกระทง|Loy Krathong
fireworks|ดอกไม้ไฟ|Fireworks
picnic|ปิกนิก|Picnic
camping|ตั้งแคมป์|Camping
selfie|ถ่ายเซลฟี่|Taking a selfie
yawn|หาว|Yawning
juggling|โยนลูกบอลสลับมือ|Juggling
cooking|ทำอาหาร|Cooking
painting|วาดรูป|Painting
reading|อ่านหนังสือ|Reading
climbing|ปีนเขา|Climbing
surfing|โต้คลื่น|Surfing
skiing|เล่นสกี|Skiing
boxing|ชกมวย|Boxing
brushing-teeth|แปรงฟัน|Brushing teeth
haircut|ตัดผม|Haircut
shower|อาบน้ำ|Taking a shower
traffic-jam|รถติด|Traffic jam
som-tam|ส้มตำ|Papaya salad
mango-sticky|ข้าวเหนียวมะม่วง|Mango sticky rice
spaghetti|สปาเกตตี|Spaghetti
popcorn|ป๊อปคอร์น|Popcorn
sandwich|แซนด์วิช|Sandwich
barber|ช่างตัดผม|Barber
dentist|หมอฟัน|Dentist
pilot|นักบิน|Pilot
nurse|พยาบาล|Nurse
mechanic|ช่างซ่อมรถ|Mechanic
postman|บุรุษไปรษณีย์|Postman
lifeguard|ไลฟ์การ์ด|Lifeguard
magician|นักมายากล|Magician
scientist|นักวิทยาศาสตร์|Scientist
detective|นักสืบ|Detective
cowboy|คาวบอย|Cowboy
knight|อัศวิน|Knight
princess|เจ้าหญิง|Princess
fairy|นางฟ้า|Fairy
zombie|ซอมบี้|Zombie
mummy|มัมมี่|Mummy
witch|แม่มด|Witch
skeleton|โครงกระดูก|Skeleton
yeti|มนุษย์หิมะ|Yeti
cyclops|ยักษ์ตาเดียว|Cyclops
windmill|กังหันลม|Windmill
igloo|อิกลู|Igloo
pagoda|เจดีย์|Pagoda
great-wall|กำแพงเมืองจีน|Great Wall
statue-liberty|เทพีเสรีภาพ|Statue of Liberty
bowling|โบว์ลิ่ง|Bowling
archery|ยิงธนู|Archery
karate|คาราเต้|Karate
tug-of-war|ชักเย่อ|Tug of war
hide-and-seek|ซ่อนหา|Hide and seek
blowing-candles|เป่าเค้ก|Blowing out candles
sunburn|ผิวไหม้แดด|Sunburn
hiccup|สะอึก|Hiccups
snoring|นอนกรน|Snoring
sweating|เหงื่อออก|Sweating
nightmare|ฝันร้าย|Nightmare
homework|การบ้าน|Homework
exam|สอบ|Exam
graduation|รับปริญญา|Graduation
vacation|ไปเที่ยว|Vacation
airport|สนามบิน|Airport
elevator|ลิฟต์|Elevator
escalator|บันไดเลื่อน|Escalator
vending-machine|ตู้กดน้ำ|Vending machine
atm|ตู้เอทีเอ็ม|ATM
wifi|ไวไฟ|Wi-Fi
password|รหัสผ่าน|Password
battery-low|แบตใกล้หมด|Low battery
alarm-clock|นาฬิกาปลุก|Alarm clock
time-machine|ไทม์แมชชีน|Time machine
black-hole|หลุมดำ|Black hole
gravity|แรงโน้มถ่วง|Gravity
echo|เสียงสะท้อน|Echo
shadow|เงา|Shadow
reflection|เงาสะท้อน|Reflection
recycle|รีไซเคิล|Recycling
global-warming|โลกร้อน|Global warming
solar-panel|แผงโซลาร์เซลล์|Solar panel
moving-house|ย้ายบ้าน|Moving house
night-market|ตลาดนัดกลางคืน|Night market
`;

const parse = (block: string, level: 1 | 2): Word[] =>
  block
    .trim()
    .split('\n')
    .map((line) => {
      const [id, th, en] = line.split('|');
      return { id: id!.trim(), th: th!.trim(), en: en!.trim(), level };
    });

export const WORDS2: Word[] = [...parse(EASY, 1), ...parse(HARD, 2)];
