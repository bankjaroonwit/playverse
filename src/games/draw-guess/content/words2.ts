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
