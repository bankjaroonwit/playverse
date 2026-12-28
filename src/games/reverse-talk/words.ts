/** Secret words, one per line: Thai|English, or a single form used in both languages. */
export const CATEGORIES = ['games', 'heroes', 'food', 'animals', 'places', 'things', 'phrases'] as const;
export type Category = (typeof CATEGORIES)[number];

const RAW: Record<Category, string> = {
  games: `Minecraft
God of War
Final Fantasy
Counter Strike
Roblox
Free Fire
Pokemon
Super Mario
Street Fighter
Resident Evil
Grand Theft Auto
Call of Duty
Angry Birds
Candy Crush
Among Us
Fall Guys
Dota
Valorant
League of Legends
Mortal Kombat
Tetris
Pac-Man
Sonic
Zelda
Genshin Impact
Overwatch
Fortnite
Subway Surfers
Plants vs Zombies
The Sims
Hollow Knight
Elden Ring
Mario Kart
Clash of Clans
Temple Run
Tekken`,
  heroes: `Iron Man
Spider-Man
Batman
Superman
Captain America
Hulk
Thor
Wonder Woman
Black Panther
Doctor Strange
Deadpool
Wolverine
Joker
Thanos
Harry Potter
Star Wars
Titanic
Avatar
Jurassic Park
Frozen
Toy Story
Transformers
โดราเอมอน|Doraemon
นารูโตะ|Naruto
วันพีซ|One Piece
ดราก้อนบอล|Dragon Ball
โคนัน|Detective Conan
ชินจัง|Shin-chan
เซเลอร์มูน|Sailor Moon
อุลตร้าแมน|Ultraman
ก็อดซิลล่า|Godzilla
คิงคอง|King Kong
มิกกี้เมาส์|Mickey Mouse
สพันจ์บ็อบ|SpongeBob
ทอมกับเจอร์รี่|Tom and Jerry
แม่นาคพระโขนง|Dracula`,
  food: `ส้มตำ|Papaya salad
ต้มยำกุ้ง|Tom yum soup
ผัดไทย|Pad thai
ข้าวมันไก่|Chicken rice
หมูกระทะ|Barbecue
ข้าวเหนียวมะม่วง|Mango sticky rice
ก๋วยเตี๋ยวเรือ|Noodle soup
ผัดกะเพรา|Basil chicken
แกงเขียวหวาน|Green curry
ไข่เจียว|Omelette
ลูกชิ้นปิ้ง|Meatball
ชานมไข่มุก|Bubble tea
กล้วยทอด|Fried banana
ข้าวผัดปู|Crab fried rice
ปาท่องโก๋|Doughnut
ขนมครก|Pancake
โรตี|Roti
ไอศกรีม|Ice cream
ช็อกโกแลต|Chocolate
พิซซ่า|Pizza
แฮมเบอร์เกอร์|Hamburger
สปาเกตตี|Spaghetti
ซูชิ|Sushi
ไก่ทอด|Fried chicken
มันฝรั่งทอด|French fries
แตงโม|Watermelon
ทุเรียน|Durian
มังคุด|Mangosteen
สับปะรด|Pineapple
สตรอว์เบอร์รี|Strawberry
น้ำพริกปลาทู|Fish and chips
บะหมี่กึ่งสำเร็จรูป|Instant noodles
ป๊อปคอร์น|Popcorn
หมูปิ้ง|Hot dog
ลาบหมู|Steak`,
  animals: `ช้าง|Elephant
ยีราฟ|Giraffe
จระเข้|Crocodile
ฮิปโปโปเตมัส|Hippopotamus
จิงโจ้|Kangaroo
เพนกวิน|Penguin
กระต่าย|Rabbit
เต่า|Turtle
ปลาฉลาม|Shark
ปลาหมึก|Octopus
ผีเสื้อ|Butterfly
แมงมุม|Spider
ตุ๊กแก|Gecko
กิ้งก่า|Lizard
นกแก้ว|Parrot
นกฮูก|Owl
ไดโนเสาร์|Dinosaur
แพนด้า|Panda
กอริลลา|Gorilla
อูฐ|Camel
ม้าลาย|Zebra
สิงโต|Lion
เสือโคร่ง|Tiger
กระรอก|Squirrel
ค้างคาว|Bat
โลมา|Dolphin
หมาจิ้งจอก|Fox
แมวน้ำ|Seal
ควาย|Buffalo
ไก่ชน|Rooster
ยุงลาย|Mosquito
แมลงสาบ|Cockroach
หอยทาก|Snail
กบ|Frog
งูเห่า|Cobra`,
  places: `กรุงเทพ|Bangkok
เชียงใหม่|Chiang Mai
ภูเก็ต|Phuket
พัทยา|Pattaya
ขอนแก่น|London
หัวหิน|Hawaii
เกาะสมุย|Paris
อยุธยา|Egypt
ญี่ปุ่น|Japan
เกาหลีใต้|South Korea
อเมริกา|America
ออสเตรเลีย|Australia
อียิปต์|New Zealand
ฝรั่งเศส|France
อินเดีย|India
โรงเรียน|School
โรงพยาบาล|Hospital
สนามบิน|Airport
ตลาดนัด|Night market
ห้างสรรพสินค้า|Shopping mall
สวนสัตว์|Zoo
สวนสนุก|Theme park
ร้านตัดผม|Barber shop
ปั๊มน้ำมัน|Petrol station
สถานีตำรวจ|Police station
โรงหนัง|Cinema
น้ำตก|Waterfall
ทะเลทราย|Desert
ภูเขาไฟ|Volcano
ดวงจันทร์|The moon
สระว่ายน้ำ|Swimming pool
ห้องสมุด|Library
ร้านสะดวกซื้อ|Supermarket
สนามฟุตบอล|Football stadium`,
  things: `โทรศัพท์มือถือ|Mobile phone
คอมพิวเตอร์|Computer
ตู้เย็น|Refrigerator
พัดลม|Electric fan
ไมโครเวฟ|Microwave
เครื่องซักผ้า|Washing machine
รถตุ๊กตุ๊ก|Taxi
มอเตอร์ไซค์|Motorcycle
จักรยาน|Bicycle
เครื่องบิน|Aeroplane
เฮลิคอปเตอร์|Helicopter
เรือดำน้ำ|Submarine
จรวด|Rocket
ร่ม|Umbrella
แว่นตา|Glasses
นาฬิกาปลุก|Alarm clock
แปรงสีฟัน|Toothbrush
กีตาร์|Guitar
ไมโครโฟน|Microphone
ฟุตบอล|Football
ลูกโป่ง|Balloon
กระเป๋าสตางค์|Wallet
รองเท้าแตะ|Flip-flops
กางเกงใน|Underwear
หมอนข้าง|Pillow
ไม้กวาด|Broomstick
กรรไกร|Scissors
ไฟฉาย|Flashlight
รีโมต|Remote control
หุ่นยนต์|Robot
ต้นคริสต์มาส|Christmas tree
พลุ|Fireworks
กล้องถ่ายรูป|Camera
หมวกกันน็อก|Helmet
เตารีด|Iron`,
  phrases: `สวัสดีครับ|Good morning
ขอบคุณมาก|Thank you very much
ฉันรักเธอ|I love you
หิวข้าวจังเลย|I am so hungry
ไปเที่ยวกันไหม|Let's go on holiday
สุขสันต์วันเกิด|Happy birthday
สวัสดีปีใหม่|Happy New Year
ฝันดีนะ|Sweet dreams
ขอโทษนะ|I am sorry
ไม่เป็นไร|Never mind
อย่าลืมล้างจาน|Do the dishes
ยืมเงินหน่อย|Lend me some money
วันนี้ร้อนมาก|It is so hot today
ง่วงนอนแล้ว|I want to sleep
ใครกินขนมฉัน|Who ate my cookie
ช่วยด้วยผีหลอก|Help, a ghost
ถูกหวยรางวัลที่หนึ่ง|I won the lottery
แบตหมดแล้ว|My battery is dead
รถติดมาก|Stuck in traffic
กินข้าวหรือยัง|Have you eaten yet
เงินเดือนออกแล้ว|It's payday
พรุ่งนี้หยุด|No work tomorrow
แม่เรียกแล้ว|Mum is calling
ขอรหัสไวไฟหน่อย|What's the wifi password
น้ำขึ้นให้รีบตัก|Time is money
ช้าช้าได้พร้าเล่มงาม|Slow and steady wins the race
หนีเสือปะจระเข้|Out of the frying pan
รักวัวให้ผูก|Better late than never
จับปลาสองมือ|Easy come, easy go
ปิดไฟด้วย|Turn off the lights`,
};

export interface Word {
  id: string;
  cat: Category;
  th: string;
  en: string;
}

export const WORDS: readonly Word[] = CATEGORIES.flatMap((cat) =>
  RAW[cat].split('\n').map((line) => {
    const [th, en] = line.split('|') as [string, string?];
    return { id: `${cat}:${th}`, cat, th, en: en ?? th };
  }),
);
