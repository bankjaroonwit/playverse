/**
 * Names for target colours, by colour group and shade. A target only gets a name
 * from the group and shade its colour actually falls in (see `bucketOf` in logic.ts).
 * Each entry is [Thai, English]. Thai names lean on things players know: fruit,
 * desserts, drinks, flowers, places.
 */
export type Family =
  'red' | 'orange' | 'yellow' | 'green' | 'teal' | 'blue' | 'purple' | 'pink' | 'brown' | 'grey';
export type Shade = 'light' | 'mid' | 'dark';

export const COLOR_NAMES: Record<Family, Record<Shade, [string, string][]>> = {
  red: {
    light: [
      ['แดงปะการัง', 'Coral'],
      ['แดงแซลมอน', 'Salmon'],
      ['แดงแตงโมปั่น', 'Watermelon Shake'],
      ['แดงลิปสติกอ่อน', 'Soft Lipstick'],
      ['แดงพีชเบอร์รี', 'Peachberry'],
    ],
    mid: [
      ['แดงทับทิม', 'Ruby'],
      ['แดงพริกสด', 'Fresh Chilli'],
      ['แดงกุหลาบ', 'Rose Red'],
      ['แดงแตงโม', 'Watermelon'],
      ['แดงสตรอว์เบอร์รี', 'Strawberry'],
      ['แดงซอสมะเขือเทศ', 'Ketchup'],
    ],
    dark: [
      ['แดงไวน์', 'Wine'],
      ['แดงเลือดหมู', 'Oxblood'],
      ['แดงอิฐเผา', 'Burnt Brick'],
      ['แดงเชอร์รีดำ', 'Dark Cherry'],
      ['แดงมะขามเปียก', 'Tamarind'],
    ],
  },
  orange: {
    light: [
      ['ส้มพีช', 'Peach'],
      ['ส้มแคนตาลูป', 'Cantaloupe'],
      ['ส้มแอปริคอต', 'Apricot'],
      ['ส้มชาเย็นนม', 'Milk Tea'],
      ['ส้มครีมส้มจี๊ด', 'Kumquat Cream'],
    ],
    mid: [
      ['ส้มพระอาทิตย์ตก', 'Sunset'],
      ['ส้มมะละกอ', 'Papaya'],
      ['ส้มฟักทอง', 'Pumpkin'],
      ['ส้มชาไทย', 'Thai Tea'],
      ['ส้มแครอท', 'Carrot'],
      ['ส้มจีวร', 'Saffron Robe'],
    ],
    dark: [
      ['ส้มอิฐ', 'Brick Orange'],
      ['ส้มสนิม', 'Rust'],
      ['ส้มอบเชย', 'Cinnamon'],
      ['ส้มดินเผา', 'Terracotta'],
      ['ส้มน้ำผึ้งป่า', 'Wild Honey'],
    ],
  },
  yellow: {
    light: [
      ['เหลืองครีม', 'Cream'],
      ['เหลืองวานิลลา', 'Vanilla'],
      ['เหลืองเนยสด', 'Butter'],
      ['เหลืองกล้วยหอม', 'Banana'],
      ['เหลืองข้าวโพดหวาน', 'Sweet Corn'],
    ],
    mid: [
      ['เหลืองมะม่วงสุก', 'Ripe Mango'],
      ['เหลืองดอกคูน', 'Golden Shower'],
      ['เหลืองมัสตาร์ด', 'Mustard'],
      ['เหลืองขมิ้น', 'Turmeric'],
      ['เหลืองไข่แดง', 'Egg Yolk'],
      ['เหลืองมะนาวเหลือง', 'Lemon'],
    ],
    dark: [
      ['เหลืองกากี', 'Khaki'],
      ['เหลืองทองเหลืองเก่า', 'Old Brass'],
      ['เหลืองน้ำผึ้งเข้ม', 'Dark Honey'],
      ['เหลืองมะกอกแห้ง', 'Dried Olive'],
      ['เหลืองโคลนทอง', 'Golden Mud'],
    ],
  },
  green: {
    light: [
      ['เขียวมิ้นต์', 'Mint'],
      ['เขียวพิสตาชิโอ', 'Pistachio'],
      ['เขียวแตงกวา', 'Cucumber'],
      ['เขียวใบชาอ่อน', 'Young Tea Leaf'],
      ['เขียวลูกแพร์', 'Pear'],
    ],
    mid: [
      ['เขียวใบเตย', 'Pandan Leaf'],
      ['เขียวมัทฉะ', 'Matcha'],
      ['เขียวมะนาว', 'Lime'],
      ['เขียวสนามหญ้า', 'Lawn'],
      ['เขียวกบ', 'Frog Green'],
      ['เขียวผักกาด', 'Lettuce'],
    ],
    dark: [
      ['เขียวป่าฝน', 'Rainforest'],
      ['เขียวมะกอก', 'Olive'],
      ['เขียวขวดแก้ว', 'Bottle Green'],
      ['เขียวสาหร่าย', 'Seaweed'],
      ['เขียวสน', 'Pine'],
    ],
  },
  teal: {
    light: [
      ['ฟ้าอมเขียวฟองคลื่น', 'Seafoam'],
      ['เขียวหยกอ่อน', 'Pale Jade'],
      ['ฟ้าสระว่ายน้ำ', 'Swimming Pool'],
      ['ฟ้ามรกตอ่อน', 'Aqua'],
    ],
    mid: [
      ['เขียวหยก', 'Jade'],
      ['ฟ้าทะเลอันดามัน', 'Andaman Sea'],
      ['เขียวน้ำตก', 'Waterfall'],
      ['เขียวนกยูง', 'Peacock'],
      ['ฟ้าเทอร์ควอยซ์', 'Turquoise'],
    ],
    dark: [
      ['เขียวหัวเป็ด', 'Teal'],
      ['เขียวลากูนลึก', 'Deep Lagoon'],
      ['เขียวป่าชายเลน', 'Mangrove'],
      ['เขียวขวดยาโบราณ', 'Apothecary'],
    ],
  },
  blue: {
    light: [
      ['ฟ้าหน้าร้อน', 'Summer Sky'],
      ['ฟ้าเบบี้', 'Baby Blue'],
      ['ฟ้าน้ำแข็ง', 'Ice Blue'],
      ['ฟ้าแป้งฝุ่น', 'Powder Blue'],
      ['ฟ้าเมฆบาง', 'Thin Cloud'],
    ],
    mid: [
      ['ฟ้ายีนส์', 'Denim'],
      ['ฟ้าทะเลลึก', 'Deep Sea'],
      ['ฟ้าโคบอลต์', 'Cobalt'],
      ['น้ำเงินนกกระเต็น', 'Kingfisher'],
      ['ฟ้าครามไทย', 'Thai Indigo'],
    ],
    dark: [
      ['น้ำเงินยามค่ำ', 'Midnight'],
      ['กรมท่า', 'Navy'],
      ['น้ำเงินหมึก', 'Ink'],
      ['น้ำเงินพายุ', 'Storm Blue'],
      ['น้ำเงินห้วงอวกาศ', 'Deep Space'],
    ],
  },
  purple: {
    light: [
      ['ม่วงลาเวนเดอร์', 'Lavender'],
      ['ม่วงไลแลค', 'Lilac'],
      ['ม่วงเผือกกวน', 'Taro Paste'],
      ['ม่วงนมเผือก', 'Taro Milk'],
      ['ม่วงดอกตะแบก', 'Crape Myrtle'],
    ],
    mid: [
      ['ม่วงอัญชัน', 'Butterfly Pea'],
      ['ม่วงมันม่วง', 'Purple Yam'],
      ['ม่วงองุ่น', 'Grape'],
      ['ม่วงกล้วยไม้', 'Orchid'],
      ['ม่วงบลูเบอร์รี', 'Blueberry'],
    ],
    dark: [
      ['ม่วงมังคุด', 'Mangosteen'],
      ['ม่วงมะเขือ', 'Eggplant'],
      ['ม่วงลูกหว้า', 'Java Plum'],
      ['ม่วงไวน์องุ่น', 'Grape Wine'],
      ['ม่วงราตรี', 'Night Violet'],
    ],
  },
  pink: {
    light: [
      ['ชมพูซากุระ', 'Sakura'],
      ['ชมพูสายไหม', 'Cotton Candy'],
      ['ชมพูนมเย็น', 'Pink Milk'],
      ['ชมพูบัลเลต์', 'Ballet Pink'],
      ['ชมพูมาการง', 'Macaron'],
    ],
    mid: [
      ['ชมพูแก้มแดง', 'Rosy Cheeks'],
      ['ชมพูแก้วมังกร', 'Dragon Fruit'],
      ['ชมพูบานเย็น', "Four O'Clock"],
      ['ชมพูดอกบัว', 'Lotus'],
      ['ชมพูบับเบิลกัม', 'Bubblegum'],
    ],
    dark: [
      ['ชมพูราสป์เบอร์รี', 'Raspberry'],
      ['ชมพูบานเย็นเข้ม', 'Deep Magenta'],
      ['ชมพูกุหลาบแห้ง', 'Dried Rose'],
      ['ชมพูเบอร์รีป่า', 'Wild Berry'],
    ],
  },
  brown: {
    light: [
      ['น้ำตาลคาราเมล', 'Caramel'],
      ['น้ำตาลลาเต้', 'Latte'],
      ['น้ำตาลขนมปังปิ้ง', 'Toast'],
      ['น้ำตาลทรายแดง', 'Brown Sugar'],
      ['เบจทราย', 'Sand'],
    ],
    mid: [
      ['น้ำตาลโกโก้', 'Cocoa'],
      ['น้ำตาลกาแฟเย็น', 'Iced Coffee'],
      ['น้ำตาลไม้สัก', 'Teak'],
      ['น้ำตาลเกาลัด', 'Chestnut'],
      ['น้ำตาลหนังกลับ', 'Suede'],
    ],
    dark: [
      ['น้ำตาลช็อกโกแลตเข้ม', 'Dark Chocolate'],
      ['น้ำตาลเอสเปรสโซ', 'Espresso'],
      ['น้ำตาลดินโคลน', 'Mud'],
      ['น้ำตาลมะฮอกกานี', 'Mahogany'],
      ['น้ำตาลเม็ดมะขาม', 'Tamarind Seed'],
    ],
  },
  grey: {
    light: [
      ['เทาเมฆ', 'Cloud'],
      ['เทาเงิน', 'Silver'],
      ['เทาหมอก', 'Mist'],
      ['เทาขี้เถ้าอ่อน', 'Pale Ash'],
      ['เทานกพิราบ', 'Dove'],
    ],
    mid: [
      ['เทาเมฆฝน', 'Rain Cloud'],
      ['เทาหินขัด', 'Polished Stone'],
      ['เทาควันไฟ', 'Smoke'],
      ['เทาซีเมนต์', 'Cement'],
      ['เทาช้าง', 'Elephant'],
    ],
    dark: [
      ['เทาถ่าน', 'Charcoal'],
      ['เทาหินภูเขาไฟ', 'Basalt'],
      ['เทาพายุ', 'Storm Grey'],
      ['เทาตะกั่ว', 'Lead'],
      ['เทายางมะตอย', 'Asphalt'],
    ],
  },
};
