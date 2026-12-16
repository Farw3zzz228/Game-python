/**
 * Процедурный генератор детального 16x16 пиксель-арта в единой тёплой фэнтези-палитре
 * для Глав 1 (Часовня), 2 (Деревня) и 3 (Ворота замка).
 */

const PALETTE = {
  ".": null,
  // Тёплый камень и стены
  "0": "#1b1715", // глубокий контур
  "1": "#2e2926", // тёмный камень
  "2": "#463f39", // средний камень
  "3": "#62584f", // светлый камень
  "4": "#7c7064", // блик камня
  "5": "#3a342f", // шов плит
  // Дерево и кожа
  "b": "#4b2e19", // тёмное дерево
  "B": "#744726", // дерево
  "n": "#9e6738", // светлое дерево
  "d": "#6e4e34", // тропинка тень
  "D": "#8c6543", // земляная тропинка
  // Золото и факелы
  "g": "#c48b28", // тёмное золото
  "G": "#f2c652", // яркое золото
  "y": "#fff19c", // свет искры / пламени
  "o": "#e66f24", // оранжевый огонь
  // Доспехи и клинок
  "s": "#7a8696", // тень стали
  "S": "#aeb9c7", // сталь
  "w": "#e7eef5", // блик стали
  // Плащ / ковёр / зелье
  "r": "#7f2321", // тёмно-алый
  "R": "#c23b32", // алый
  "p": "#ef6b5b", // светло-алый
  // Природа (трава, мох, вода)
  "e": "#2e5c36", // тёмная трава
  "E": "#4b8546", // трава
  "l": "#77b058", // светлая трава
  "u": "#26557d", // глубокая вода
  "U": "#3f7fb0", // вода
  "c": "#88c9e8", // блик воды
  // Замковый синий / магия / монстры
  "z": "#233d63", // тёмно-синий ковёр
  "Z": "#365f96", // королевский синий
  "a": "#5d8fd1", // светло-синий
  "v": "#3d2b57", // тёмная тень безмолвия
  "V": "#6c4b9e", // фиолетовая аура
  "m": "#b892ff", // свет рун
  "k": "#e8c4a0", // кожа лица
  "K": "#c49872", // тень кожи
  "h": "#f4e6c4", // пергамент
  "t": "#4e6b38", // кожа гоблина / тролля
  "T": "#6e944f", // светлая кожа гоблина / тролля
  "f": "#28402e", // болотная трясина
  "F": "#3f6340", // светлая трясина
  "q": "#2a2733", // пещерный тёмный камень
  "Q": "#433e52", // пещерный светлый камень
  "L": "#ff4f1f", // яркая лава
  "W": "#c7d4e6", // призрачный свет / мрамор
  "C": "#4fd1c5", // бирюзовый кристалл
};

function drawGridToCanvas(grid, customMap = null) {
  const h = grid.length;
  const w = grid[0].length;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  for (let y = 0; y < h; y++) {
    const row = grid[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      const color = (customMap && ch in customMap) ? customMap[ch] : PALETTE[ch];
      if (color) {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  return canvas;
}

function registerTexture(scene, key, grid, customMap = null) {
  if (scene.textures.exists(key)) return;
  const canvas = drawGridToCanvas(grid, customMap);
  scene.textures.addCanvas(key, canvas);
}

// ---------- ТАЙЛЫ 16x16 (Главы 1, 2, 3) ----------
const TILE_FLOOR_0 = [
  "5222222522222225",
  "2333332523333322",
  "2322232523222322",
  "2322222523222222",
  "2322222523222222",
  "2222222522222222",
  "2222222522222222",
  "5555555555555555",
  "2225222222252222",
  "3325233333252332",
  "2225232222252322",
  "2225232222252322",
  "2225222222252222",
  "2225222222252222",
  "2225222222252222",
  "5555555555555555",
];

const TILE_FLOOR_CRACKED = [
  "5222222522222225",
  "2333332523333322",
  "2321232523222322",
  "2322122523222222",
  "2322112523222222",
  "2221221522222222",
  "2222222122222222",
  "5555555515555555",
  "2225222212252222",
  "3325233313252332",
  "2225232122252322",
  "2225232222252322",
  "2225222222252222",
  "2225222222252222",
  "2225222222252222",
  "5555555555555555",
];

const TILE_WALL = [
  "0000000000000000",
  "0444444044444440",
  "0333333033333330",
  "0333333033333330",
  "0222222022222220",
  "0000000000000000",
  "0333044444403330",
  "0222033333302220",
  "0222033333302220",
  "0111022222201110",
  "0000000000000000",
  "0222222022222220",
  "0111111011111110",
  "0111111011111110",
  "0111111011111110",
  "0000000000000000",
];

const TILE_PILLAR = [
  "5220000000000225",
  "2304444444444032",
  "2303333333333032",
  "2202222222222022",
  "2220433333320222",
  "2220433333320222",
  "2220433223320222",
  "5550433223320555",
  "2220433223320222",
  "2220433223320222",
  "2220332222210222",
  "2204333333321022",
  "2203333333211022",
  "2202222222111022",
  "2220000000000222",
  "5555555555555555",
];

const TILE_CARPET = [
  "5222222522222225",
  "2gggggggggggggg2",
  "2gGrrrrrrrrrrGg2",
  "2grRRRRRRRRRRrg2",
  "2grRppppppppRrg2",
  "2grRpRRRRRRpRrg2",
  "2grRpRGGGGpRRrg2",
  "2grRpRGRRGpRRrg2",
  "2grRpRGRRGpRRrg2",
  "2grRpRGGGGpRRrg2",
  "2grRpRRRRRRpRrg2",
  "2grRppppppppRrg2",
  "2grRRRRRRRRRRrg2",
  "2gGrrrrrrrrrrGg2",
  "2gggggggggggggg2",
  "5555555555555555",
];

const TILE_ALTAR = [
  "5222222522222225",
  "2333333333333332",
  "2300000000000032",
  "230222mmmm222032",
  "23022mGGGGm22032",
  "2302mG2222Gm2032",
  "230mG2mGGm2Gm032",
  "230mG2GmmG2Gm032",
  "230mG2GmmG2Gm032",
  "230mG2mGGm2Gm032",
  "2302mG2222Gm2032",
  "23022mGGGGm22032",
  "230222mmmm222032",
  "2300000000000032",
  "2333333333333332",
  "5555555555555555",
];

const TILE_GRASS_0 = [
  "EEEEEEEEEEEEEEEE",
  "EEleEEEEEEEElEEE",
  "EEeEEEEEEEEeeEEE",
  "EEEEEEEEEEEEEEEE",
  "EEEEEEElEEEEEEEE",
  "EEEEEEEeEEEEEEEE",
  "EElEEEEEEEEEleEE",
  "EEeEEEEEEEEEEeEE",
  "EEEEEEEEEEEEEEEE",
  "EEEEleEEEEEEEEEE",
  "EEEEeEEEEElEEEEE",
  "EEEEEEEEEEeEEEEE",
  "EEEEEEEEEEEEEEEE",
  "EEElEEEEEEEEElEE",
  "EEEeEEEEEEEEEEeE",
  "EEEEEEEEEEEEEEEE",
];

const TILE_GRASS_1 = [
  "EEEEEEEEEEEEEEEE",
  "EElEEEEEEEEElEEE",
  "EEeEEEEEEEEeeEEE",
  "EEEEEEEEEEEEEEEE",
  "EEEEEEleEEEEEEEE",
  "EEEEEEEeEEEEEEEE",
  "EEElEEEEEEEElEEE",
  "EEeEEEEEEEEEEeEE",
  "EEEEEEEEEEEEEEEE",
  "EEElEEEEEEEEEEEE",
  "EEEEeEEEEleEEEEE",
  "EEEEEEEEEEeEEEEE",
  "EEEEEEEEEEEEEEEE",
  "EEleEEEEEEEEElEE",
  "EEEeEEEEEEEEEEeE",
  "EEEEEEEEEEEEEEEE",
];

const TILE_WATER_0 = [
  "UUUUUUUUUUUUUUUU",
  "UccUUUUUUUUUUuUU",
  "UUUUUUuUUUUUUUUU",
  "UUUUUUUUUUUccUUU",
  "UUuUUUUUUUUUUUUU",
  "UUUUUUUccUUUUUUU",
  "UUUUUUUUUUUUUuUU",
  "UccUUUUUUUUUUUUU",
  "UUUUUuUUUUUccUUU",
  "UUUUUUUUUUUUUUUU",
  "UUUccUUUUuUUUUUU",
  "UUUUUUUUUUUUUUUU",
  "UUUUUUUUUccUUUUU",
  "UuUUUUUUUUUUUUuU",
  "UUUUccUUUUUUUUUU",
  "UUUUUUUUUUUUUUUU",
];

const TILE_WATER_1 = [
  "UUUUUUUUUUUUUUUU",
  "UUUccUUUUUUUUuUU",
  "UUUUUUUUuUUUUUUU",
  "UUUUUUUUUUUUUccU",
  "UUUUuUUUUUUUUUUU",
  "UUUUUUUUUccUUUUU",
  "UUUUUUUUUUUUUUuU",
  "UUUccUUUUUUUUUUU",
  "UUUUUUUuUUUUUccU",
  "UUUUUUUUUUUUUUUU",
  "UUUUUccUUUuUUUUU",
  "UUUUUUUUUUUUUUUU",
  "UUUUUUUUUUUccUUU",
  "UUUuUUUUUUUUUUuU",
  "UUUUUUccUUUUUUUU",
  "UUUUUUUUUUUUUUUU",
];

// Глава 2: Деревня
const TILE_DIRT = [
  "DDDDDDDDDDDDDDDD",
  "DDdDDDDDDDDnDDDD",
  "DDDDDDDDDDDDDDDD",
  "DDDDDDnDDDDDDdDD",
  "DDDDDDDDDDDDDDDD",
  "DDnDDDDDDdDDDDDD",
  "DDDDDDDDDDDDDDDD",
  "DDDDDDDDDDDDnDDD",
  "DDDDdDDDDDDDDDDD",
  "DDDDDDDDDDDDDDDD",
  "DDDDDDDDnDDDDDDD",
  "DDdDDDDDDDDDDdDD",
  "DDDDDDDDDDDDDDDD",
  "DDDDDDnDDDDDDDDD",
  "DDDDDDDDDDdDDDDD",
  "DDDDDDDDDDDDDDDD",
];

const TILE_WOOD = [
  "0BBBBBB0BBBBBB0B",
  "0nnnnnn0nnnnnn0n",
  "0BBBBBB0BBBBBB0B",
  "0bbbbbb0bbbbbb0b",
  "0000000000000000",
  "BBB0BBBBBB0BBBBB",
  "nnn0nnnnnn0nnnnn",
  "BBB0BBBBBB0BBBBB",
  "bbb0bbbbbb0bbbbb",
  "0000000000000000",
  "0BBBBBB0BBBBBB0B",
  "0nnnnnn0nnnnnn0n",
  "0BBBBBB0BBBBBB0B",
  "0bbbbbb0bbbbbb0b",
  "0000000000000000",
  "bbbbbbbbbbbbbbbb",
];

const TILE_WOOD_WALL = [
  "0000000000000000",
  "0nnnnnnnnnnnnnn0",
  "0BBBBBBBBBBBBBB0",
  "0bbbbbbbbbbbbbb0",
  "0000000000000000",
  "0nnnnnnnnnnnnnn0",
  "0BBBBBBBBBBBBBB0",
  "0bbbbbbbbbbbbbb0",
  "0000000000000000",
  "0nnnnnnnnnnnnnn0",
  "0BBBBBBBBBBBBBB0",
  "0bbbbbbbbbbbbbb0",
  "0000000000000000",
  "0BBBBBBBBBBBBBB0",
  "0bbbbbbbbbbbbbb0",
  "0000000000000000",
];

const TILE_BUSH = [
  "EEEEEEEEEEEEEEEE",
  "EEEE00000000EEEE",
  "EE00llllllll00EE",
  ".0llEEEEEEEEll0.",
  "0lEEEEllllEEEEl0",
  "0lEEElEEEEleEEl0",
  "0EEEEeEEEEeeEEE0",
  "0EEEEEEEEEEEEEE0",
  "0eEEEEEEEEEEEEe0",
  "0eeEEEEEEEEEEee0",
  ".0eeEEEEEEEEee0.",
  "..00eeeeeeee00..",
  "....000bb000....",
  "......0bb0......",
  "......0000......",
  "EEEEEEEEEEEEEEEE",
];

// Глава 3: Ворота замка
const TILE_COBBLE = [
  "5333352222533335",
  "3444352332534443",
  "3333352222533333",
  "5555555555555555",
  "2253333352222252",
  "2253444352333252",
  "2253333352222252",
  "5555555555555555",
  "3333522222533335",
  "3443523332534435",
  "3333522222533335",
  "5555555555555555",
  "2225333352222533",
  "2225344352332534",
  "2225333352222533",
  "5555555555555555",
];

const TILE_CASTLE_WALL = [
  "0000..0000..0000",
  "0440..0440..0440",
  "0330000330000330",
  "0333333333333330",
  "0222222222222220",
  "0000000000000000",
  "0333304444033330",
  "0222203333022220",
  "0111102222011110",
  "0000000000000000",
  "0444403333044440",
  "0333302222033330",
  "0222201111022220",
  "0000000000000000",
  "0111111111111110",
  "0000000000000000",
];

const TILE_ROYAL_CARPET = [
  "5333333533333335",
  "3gggggggggggggg3",
  "3gGzzzzzzzzzzGg3",
  "3gzZZZZZZZZZZzg3",
  "3gzZaaaaaaaaZzg3",
  "3gzZaZZZZZZaZzg3",
  "3gzZaZGGGGaZZzg3",
  "3gzZaZGZZGaZZzg3",
  "3gzZaZGZZGaZZzg3",
  "3gzZaZGGGGaZZzg3",
  "3gzZaZZZZZZaZzg3",
  "3gzZaaaaaaaaZzg3",
  "3gzZZZZZZZZZZzg3",
  "3gGzzzzzzzzzzGg3",
  "3gggggggggggggg3",
  "5333333533333335",
];

// ---------- ОБЪЕКТЫ МИРА ----------
const SPRITE_CHEST_CLOSED = [
  "................",
  "................",
  "..000000000000..",
  ".0BBBBBBBBBBBB0.",
  ".0BnnnnnnnnnnB0.",
  ".0BggggggggggB0.",
  ".0bbbbbbbbbbbb0.",
  ".000000GG000000.",
  ".0BBBBgGGgBBBB0.",
  ".0Bnnn0GG0nnnB0.",
  ".0BBBB0000BBBB0.",
  ".0BBBBBBBBBBBB0.",
  ".0bbbbbbbbbbbb0.",
  "..000000000000..",
  "................",
  "................",
];

const SPRITE_CHEST_OPEN = [
  "................",
  "..000000000000..",
  ".0BnnnnnnnnnnB0.",
  ".0BBBBBBBBBBBB0.",
  ".00000000000000.",
  ".00111GyyG11100.",
  ".0B11GyyyyG11B0.",
  ".000000GG000000.",
  ".0BBBBgGGgBBBB0.",
  ".0Bnnn0GG0nnnB0.",
  ".0BBBB0000BBBB0.",
  ".0BBBBBBBBBBBB0.",
  ".0bbbbbbbbbbbb0.",
  "..000000000000..",
  "................",
  "................",
];

const SPRITE_DOOR_CLOSED = [
  "0000000000000000",
  "0330330330330330",
  "0220ss0220ss0220",
  "0220SS0220SS0220",
  "0000SS0000SS0000",
  "0ss0SS0ss0SS0ss0",
  "0SS0SS0SS0SS0SS0",
  "0SS0GG0SS0GG0SS0",
  "0SS0GG0SS0GG0SS0",
  "0SS0SS0SS0SS0SS0",
  "0000SS0000SS0000",
  "0ss0SS0ss0SS0ss0",
  "0SS0SS0SS0SS0SS0",
  "0220SS0220SS0220",
  "0110ss0110ss0110",
  "0000000000000000",
];

const SPRITE_DOOR_OPEN = [
  "0000........0000",
  "0330........0330",
  "0220........0220",
  "0220........0220",
  "0220........0220",
  "0220........0220",
  "0220........0220",
  "0220........0220",
  "0220........0220",
  "0220........0220",
  "0220........0220",
  "0220........0220",
  "0220........0220",
  "0220........0220",
  "0110........0110",
  "0000........0000",
];

const SPRITE_TORCH_0 = [
  "................",
  ".......y........",
  "......yGy.......",
  ".....yoGoy......",
  ".....ooGoo......",
  "......ooo.......",
  "......000.......",
  ".....0sss0......",
  "......0B0.......",
  "......0B0.......",
  "......0b0.......",
  "......0b0.......",
  ".......0........",
  "................",
  "................",
  "................",
];

const SPRITE_TORCH_1 = [
  "................",
  "......y.........",
  ".....yGyo.......",
  "......oGy.......",
  ".....ooGoo......",
  "......ooo.......",
  "......000.......",
  ".....0sss0......",
  "......0B0.......",
  "......0B0.......",
  "......0b0.......",
  "......0b0.......",
  ".......0........",
  "................",
  "................",
  "................",
];

const SPRITE_TORCH_2 = [
  "................",
  "........y.......",
  "......oyGy......",
  "......yGo.......",
  ".....ooGoo......",
  "......ooo.......",
  "......000.......",
  ".....0sss0......",
  "......0B0.......",
  "......0B0.......",
  "......0b0.......",
  "......0b0.......",
  ".......0........",
  "................",
  "................",
  "................",
];

const SPRITE_SCROLL = [
  "................",
  "................",
  ".....000000.....",
  "....0GhhhhG0....",
  "....00hhhh00....",
  ".....0hbbh0.....",
  ".....0hhhh0.....",
  ".....0hbbh0.....",
  ".....0hRRh0.....",
  ".....0hhhh0.....",
  "....00hhhh00....",
  "....0GhhhhG0....",
  ".....000000.....",
  "................",
  "................",
  "................",
];

const SPRITE_COINS = [
  "................",
  "................",
  "......0000......",
  ".....0GGGG0.....",
  "......0gg0......",
  "....00BBBB00....",
  "...0BnnnnnnB0...",
  "...0BnGGGGnB0...",
  "..0BBnGyyGnBB0..",
  "..0BBnGGGGnBB0..",
  "...0BnnnnnnB0...",
  "...0bbbbbbbb0...",
  "....00000000....",
  "................",
  "................",
  "................",
];

const SPRITE_KEY = [
  "................",
  "................",
  "......0000......",
  ".....0GGGG0.....",
  ".....0G00G0.....",
  ".....0GGGG0.....",
  "......0GG0......",
  ".......0G0......",
  ".......0G000....",
  ".......0GGG0....",
  ".......0G000....",
  ".......0GGG0....",
  ".......00000....",
  "................",
  "................",
  "................",
];

const SPRITE_POTION = [
  "................",
  "......0000......",
  "......0nn0......",
  ".....000000.....",
  "......0ww0......",
  ".....0wRRw0.....",
  "....0wRRRRw0....",
  "...0wRRppRRw0...",
  "...0wRRRRRRw0...",
  "...0wRRRRRRw0...",
  "...0wrrrrrrw0...",
  "....0rrrrrr0....",
  ".....000000.....",
  "................",
  "................",
  "................",
];

const SPRITE_SHARD = [
  ".......0........",
  "......0y0.......",
  ".....0yGy0......",
  "....0yGmmG0.....",
  "...0yGmGGmG0....",
  "...0GmGyyGm0....",
  "..0GmmGyyGmm0...",
  "..0GmmGyyGmm0...",
  "...0GmGyyGm0....",
  "...0gGmGGmGg0...",
  "....0gGmmGg0....",
  ".....0gGGg0.....",
  "......0gg0......",
  ".......00.......",
  "................",
  "................",
];

const SPRITE_FLOWER = [
  "................",
  "................",
  ".......y........",
  "......yGy.......",
  ".......y........",
  ".......E........",
  "......eEe.......",
  "................",
  "................",
  "..........p.....",
  ".........pyp....",
  "..........p.....",
  "..........E.....",
  "................",
  "................",
  "................",
];

// ---------- РЫЦАРЬ АРДЕН ----------
const HERO_IDLE_0 = [
  "......0000......",
  ".....0RRRR0.....",
  "....00SSSS00....",
  "...0SSwwwwSS0...",
  "...0SS0000SS0...",
  "...0S0k00k0S0...",
  "....0SSSSSS0....",
  "...0RRSSSSRR0...",
  "..0RRSSGGSSRR0..",
  "..0R0SSSSSS0R0..",
  "..000SSssSS000..",
  "....0SSSSSS0....",
  "....0ss00ss0....",
  "....0bb00bb0....",
  "....000..000....",
  "................",
];

const HERO_IDLE_1 = [
  "................",
  "......0000......",
  ".....0RRRR0.....",
  "....00SSSS00....",
  "...0SSwwwwSS0...",
  "...0SS0000SS0...",
  "...0S0k00k0S0...",
  "....0SSSSSS0....",
  "...0RRSSSSRR0...",
  "..0RRSSGGSSRR0..",
  "..0R0SSSSSS0R0..",
  "..000SSssSS000..",
  "....0ss00ss0....",
  "....0bb00bb0....",
  "....000..000....",
  "................",
];

const HERO_WALK_R0 = [
  ".....0000.......",
  "....0RRRR0......",
  "....00SSSS00....",
  "...0SSwwwwSS0...",
  "...0SSS000SS0...",
  "...0SSS0k0kS0...",
  "....0SSSSSS0....",
  "..0RRRSSSS00....",
  "..0RRRSSGGS00...",
  "..0RR0SSSSSS0...",
  "...000SSssS0....",
  "....0SSSSS0.....",
  "...0ss0..0ss0...",
  "...0bb0..0bb0...",
  "...000....000...",
  "................",
];

const HERO_WALK_R1 = [
  "......0000......",
  ".....0RRRR0.....",
  "....00SSSS00....",
  "...0SSwwwwSS0...",
  "...0SSS000SS0...",
  "...0SSS0k0kS0...",
  "....0SSSSSS0....",
  "..0RRRSSSS00....",
  "..0RRRSSGGS00...",
  "..0RR0SSSSSS0...",
  "...000SSssS0....",
  "....0SSSSS0.....",
  ".....0ss0ss0....",
  ".....0bb0bb0....",
  ".....000000.....",
  "................",
];

const HERO_WALK_UP = [
  "......0000......",
  ".....0RRRR0.....",
  "....00SSSS00....",
  "...0SSSSSSSS0...",
  "...0SSssssSS0...",
  "...0SssssssS0...",
  "....0RRRRRR0....",
  "...0RRRRRRRR0...",
  "..0RRrrrrrrRR0..",
  "..0RRrrrrrrRR0..",
  "..0RRrrrrrrRR0..",
  "...0RrrrrrrR0...",
  "....0ss00ss0....",
  "....0bb00bb0....",
  "....000..000....",
  "................",
];

const HERO_ATTACK = [
  ".....0000.......",
  "....0RRRR0....0.",
  "....00SSSS0..0w0",
  "...0SSwwwwS0.0w0",
  "...0SSS000S00wS0",
  "...0SSS0k0k0wS0.",
  "....0SSSSSS0G0..",
  "..0RRRSSSS0GG0..",
  "..0RRRSSGG0B0...",
  "..0RR0SSSS00....",
  "...000SSssS0....",
  "....0SSSSS0.....",
  "...0ss0..0ss0...",
  "...0bb0..0bb0...",
  "...000....000...",
  "................",
];

const HERO_CAST = [
  "..y...0000...y..",
  ".yGy.0RRRR0.yGy.",
  "..y.00SSSS00.y..",
  "...0SSwwwwSS0...",
  "...0SS0000SS0...",
  "...0S0k00k0S0...",
  "..000SSSSSS000..",
  ".0SS0SSGGSS0SS0.",
  "..000SSSSSS000..",
  "...0RRSSSSRR0...",
  "...0RRssssRR0...",
  "....0SSSSSS0....",
  "....0ss00ss0....",
  "....0bb00bb0....",
  "....000..000....",
  "................",
];

const HERO_VICTORY = [
  ".......0w0......",
  "......0ww0......",
  "......0wS0......",
  ".....00GG00.....",
  ".....0RRRR0.....",
  "....00SSSS00....",
  "...0SSwwwwSS0...",
  "...0S0k00k0S0...",
  "..0RRSSSSSSRR0..",
  "..0R0SSGGSS0R0..",
  "...00SSSSSS00...",
  "....0SSSSSS0....",
  "....0ss00ss0....",
  "....0bb00bb0....",
  "....000..000....",
  "................",
];

// ---------- СВЕТЛЯЧОК ИСКРА ----------
const ISKRA_0 = [
  "................",
  "................",
  ".......y........",
  "......yGy.......",
  ".....yGyyG......",
  "....yGyyyyG.....",
  ".....yGyyG......",
  "......yGy.......",
  ".......y........",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
];

const ISKRA_1 = [
  "................",
  ".......y........",
  "......y.y.......",
  ".....yGyyG......",
  "....yGyyyyG.....",
  ".....yGyyG......",
  "......yGy.......",
  ".......y........",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
];

// ---------- ВРАГИ ГЛАВ 1, 2 И 3 ----------
const ENEMY_SHADOW_0 = [
  "................",
  ".....000000.....",
  "....0vvvvvv0....",
  "...0vvVVVVvv0...",
  "..0vvVVVVVVvv0..",
  "..0vVm0VV0mVv0..",
  "..0vVmmVVmmVv0..",
  "..0vvVVVVVVvv0..",
  "...0vvVVVVvv0...",
  "...0vvvvvvvv0...",
  "..0vv0vvvv0vv0..",
  "..0v0.0vv0.0v0..",
  "..00...00...00..",
  "................",
  "................",
  "................",
];

const ENEMY_SHADOW_1 = [
  "................",
  "................",
  ".....000000.....",
  "....0vvvvvv0....",
  "...0vvVVVVvv0...",
  "..0vvVVVVVVvv0..",
  "..0vVm0VV0mVv0..",
  "..0vVmmVVmmVv0..",
  "..0vvVVVVVVvv0..",
  "...0vvVVVVvv0...",
  "...0v0vvvv0v0...",
  "....0.0vv0.0....",
  ".......00.......",
  "................",
  "................",
  "................",
];

const ENEMY_SHARD_0 = [
  "......0000......",
  ".....033330.....",
  "....03444330....",
  "...0332222330...",
  "..0322m22m2230..",
  "..0322m22m2230..",
  "..022222222220..",
  ".03221111112230.",
  ".03212222221230.",
  "..022222222220..",
  "...0221111220...",
  "...0220..0220...",
  "...0110..0110...",
  "...000....000...",
  "................",
  "................",
];

const BOSS_WARDEN_0 = [
  "..00........00..",
  "..030.0000.030..",
  "..033033330330..",
  "...0332222330...",
  "...022m00m220...",
  "...022mm0m220...",
  "..002222222200..",
  ".03322VVVV22330.",
  "03222VmmmmV22230",
  "02202VVVVVV20220",
  "010.02222220.010",
  "00..02211220..00",
  "....02200220....",
  "...0220..0220...",
  "...0110..0110...",
  "...000....000...",
];

const BOSS_WARDEN_1 = [
  "..00........00..",
  "..030.0000.030..",
  "..033033330330..",
  "...0332222330...",
  "...022y00y220...",
  "...022mm0m220...",
  "..002222222200..",
  ".03322VVVV22330.",
  "03222VmGGmV22230",
  "02202VVVVVV20220",
  "010.02222220.010",
  "00..02211220..00",
  "....02200220....",
  "...0220..0220...",
  "...0110..0110...",
  "...000....000...",
];

// Глава 2: Гоблин-воришка, Лютый Волк, Босс Жадный Тролль
const ENEMY_GOBLIN_0 = [
  "................",
  "....00....00....",
  "...0TT0000TT0...",
  "....0TTTTTT0....",
  "...0TTR00RTT0...",
  "....0TTTTTT0....",
  ".....0tGGt0.....",
  "....0BBBBBB0....",
  "...0BnnnnnnB0...",
  "...0B0BBBB0B0...",
  "....00BBBB00....",
  ".....0tt0tt0....",
  ".....0bb0bb0....",
  ".....000.000....",
  "................",
  "................",
];

const ENEMY_WOLF_0 = [
  "................",
  "................",
  "..00........00..",
  ".0330......0330.",
  ".03220000002230.",
  "..022222222220..",
  "..02R022220R20..",
  "..022221122220..",
  "...0222ww2220...",
  "...0112222110...",
  "..011011110110..",
  "..010.0110.010..",
  "..00...00...00..",
  "................",
  "................",
  "................",
];

const BOSS_TROLL_0 = [
  "....00000000....",
  "...0TTTTTTTT0...",
  "..0TTt0000tTT0..",
  "..0TTR0TT0RTT0..",
  "..0TTTTTTTTTT0..",
  ".00tTTwwwwTTt00.",
  "0tt0TTTTTTTT0tt0",
  "0t0.0GGGGGG0.0t0",
  "00..0GggggG0..00",
  "....0BBBBBB0....",
  "...0BB0000BB0...",
  "...0tt0..0tt0...",
  "..0ttt0..0ttt0..",
  "..0000....0000..",
  "................",
  "................",
];

const BOSS_TROLL_1 = [
  "................",
  "....00000000....",
  "...0TTTTTTTT0...",
  "..0TTt0000tTT0..",
  "..0TTR0TT0RTT0..",
  "..0TTTTTTTTTT0..",
  ".00tTTwwwwTTt00.",
  "0tt0TTTTTTTT0tt0",
  "0t0.0GyyyyG0.0t0",
  "00..0GggggG0..00",
  "....0BBBBBB0....",
  "...0BB0000BB0...",
  "...0tt0..0tt0...",
  "..0ttt0..0ttt0..",
  "..0000....0000..",
  "................",
];

// Глава 3: Стражник Бастиона, Каменная Горгулья, Босс Сфинкс
const ENEMY_GUARD_0 = [
  ".....000000.....",
  "....0ZZZZZZ0....",
  "...00SSSSSS00...",
  "..0SSwwwwwwSS0..",
  "..0SS000000SS0..",
  "..0S0R0000R0S0..",
  "...0SSSSSSSS0...",
  "..0ZZSSSSSSZZ0..",
  ".0ZZSSGGGGSSZZ0.",
  ".0Z0SSSSSSSS0Z0.",
  ".000SSssssSS000.",
  "...0SSSSSSSS0...",
  "...0ss0..0ss0...",
  "...0110..0110...",
  "...000....000...",
  "................",
];

const ENEMY_GARGOYLE_0 = [
  ".00..........00.",
  "0330..0000..0330",
  "0322003333002230",
  ".02223322332220.",
  "..0223m00m3220..",
  "...0233333320...",
  "..033222222330..",
  ".03222111122230.",
  ".020.022220.020.",
  ".00..022220..00.",
  ".....020020.....",
  "....02200220....",
  "....01100110....",
  "....000..000....",
  "................",
  "................",
];

const BOSS_SPHINX_0 = [
  "....00000000....",
  "...0GGGGGGGG0...",
  "..0GzGzGzGzGz0..",
  "..0GkkkkkkkkG0..",
  "..0Gk0mkk0mkG0..",
  "..0GkkkkkkkkG0..",
  ".00GGkGGGGkGG00.",
  "0nn0GGGGGGGG0nn0",
  "0n0.0nnnnnn0.0n0",
  "00..0nnnnnn0..00",
  "...0nn0000nn0...",
  "..0nn0....0nn0..",
  "..0BB0....0BB0..",
  "..000......000..",
  "................",
  "................",
];

const BOSS_SPHINX_1 = [
  "....00000000....",
  "...0GGGGGGGG0...",
  "..0GzGzGzGzGz0..",
  "..0GkkkkkkkkG0..",
  "..0Gk0ykk0ykG0..",
  "..0GkkkkkkkkG0..",
  ".00GGkGGGGkGG00.",
  "0nn0GGGGGGGG0nn0",
  "0n0.0nGGGGn0.0n0",
  "00..0nnnnnn0..00",
  "...0nn0000nn0...",
  "..0nn0....0nn0..",
  "..0BB0....0BB0..",
  "..000......000..",
  "................",
  "................",
];


// ---------- ТАЙЛЫ ГЛАВ 5–12 ----------
const TILE_SWAMP_0 = [
  "ffffffffffffffff",
  "ffFfffffffffFfff",
  "fffffffffFffffff",
  "ffffefffffffffff",
  "ffffffffffffFfff",
  "ffFffffeffffffff",
  "ffffffffffffffff",
  "fffffffFffffefff",
  "fffFffffffffffff",
  "fffffffffffFffff",
  "fffffeffffffffff",
  "fffffffffFffffff",
  "ffFfffffffffffff",
  "ffffffffffffefff",
  "fffffFffffffffff",
  "ffffffffffffffff",
];

const TILE_SWAMP_1 = [
  "ffffffffffffffff",
  "ffffFfffffffffFf",
  "fffffffffffFffff",
  "ffffffefffffffff",
  "ffffffffffffffFf",
  "ffffFffffeffffff",
  "ffffffffffffffff",
  "fffffffffFffffef",
  "fffffFffffffffff",
  "fffffffffffffFff",
  "fffffffeffffffff",
  "fffffffffffFffff",
  "ffffFfffffffffff",
  "ffffffffffffffef",
  "fffffffFffffffff",
  "ffffffffffffffff",
];

const TILE_MOSS = [
  "eeeeeEEeeeeeEEee",
  "eeEeeEEeeEeeEEee",
  "eeeeeEeeeeelEeee",
  "eEeeeeeEeeeeeEee",
  "eeEEeeeeeEEeeeee",
  "eeeeeEeeeeeeEeee",
  "eEeeeeeEEeeeeeEe",
  "eeeeelEeeeeeEeee",
  "eeEeeeeeeEeeeeee",
  "eeeeeEEeeeeeEEee",
  "eEeeeeeEeeeeeEee",
  "eeeeEeeeeelEeeee",
  "eeEeeeeEeeeeeEee",
  "eeeeEEeeeeeEEeee",
  "eEeeeeeeEeeeeeEe",
  "eeeeeEeeeeeEeeee",
];

const TILE_CAVE_FLOOR = [
  "qqqqqqqqqqqqqqqq",
  "qQQqqqqqqqQQqqqq",
  "qqqqq1qqqqqqqqqq",
  "qqqqqqqqqqqQqqqq",
  "qqQqqqqqqqqqqqqq",
  "qqqqqqqq1qqqqQqq",
  "qqqqqQqqqqqqqqqq",
  "q1qqqqqqqqqQQqqq",
  "qqqqqqqqqqqqqqqq",
  "qqqQQqqqqq1qqqqq",
  "qqqqqqqqqqqqqQqq",
  "qqQqqqqQqqqqqqqq",
  "qqqqqqqqqqqq1qqq",
  "qqqq1qqqqQqqqqqq",
  "qQqqqqqqqqqqQqqq",
  "qqqqqqqqqqqqqqqq",
];

const TILE_CAVE_WALL = [
  "0000000000000000",
  "0QQQQQ00QQQQQQQ0",
  "0Qqqqq00QqqCqqQ0",
  "0qqqqq00qqCCqqq0",
  "0qqqqq0000qqqqq0",
  "00000qqqq0000000",
  "0QQ0qqqqqq0QQQQ0",
  "0Qqqqq11qqqQqqQ0",
  "0qqqq1111qqqqqq0",
  "00000qqqq0000000",
  "0QQQQ0000QQQQQQ0",
  "0QqqQ0QQ0QqqqqQ0",
  "0qqqq0Qqqqqqqqq0",
  "011110qqqq111110",
  "0111101111111110",
  "0000000000000000",
];

const TILE_BOOKSHELF = [
  "0000000000000000",
  "0BBBBBBBBBBBBBB0",
  "0B0RR0GG0ZZ0EE00",
  "0B0RR0GG0ZZ0EE00",
  "0B0rr0gg0zz0ee00",
  "0bbbbbbbbbbbbbb0",
  "0000000000000000",
  "0B0ZZ0RR0mm0GG00",
  "0B0ZZ0RR0mm0GG00",
  "0B0zz0rr0VV0gg00",
  "0bbbbbbbbbbbbbb0",
  "0000000000000000",
  "0B0EE0GG0RR0ZZ00",
  "0B0ee0gg0rr0zz00",
  "0bbbbbbbbbbbbbb0",
  "0000000000000000",
];

const TILE_MARKET_FLOOR = [
  "DhhDhhDhhDhhDhhD",
  "hDDhDDhDDhDDhDDh",
  "hDDhDDhDDhDDhDDh",
  "DhhDhhDhhDhhDhhD",
  "hhDhhDhhDhhDhhDh",
  "DDhDDhDDhDDhDDhD",
  "DDhDDhDDhDDhDDhD",
  "hhDhhDhhDhhDhhDh",
  "DhhDhhDhhDhhDhhD",
  "hDDhDDhDDhDDhDDh",
  "hDDhDDhDDhDDhDDh",
  "DhhDhhDhhDhhDhhD",
  "hhDhhDhhDhhDhhDh",
  "DDhDDhDDhDDhDDhD",
  "DDhDDhDDhDDhDDhD",
  "hhDhhDhhDhhDhhDh",
];

const TILE_MARKET_STALL = [
  "0000000000000000",
  "0RRwwRRwwRRwwRR0",
  "0RRwwRRwwRRwwRR0",
  "0rrSSrrSSrrSSrr0",
  "0000000000000000",
  "0BnnnnnnnnnnnnB0",
  "0B0GG0RR0EE0GG00",
  "0B0gg0rr0ee0gg00",
  "0BBBBBBBBBBBBBB0",
  "0nnnnnnnnnnnnnn0",
  "0BBBBBBBBBBBBBB0",
  "0bbbbbbbbbbbbbb0",
  "0b0BBBBBBBBBB0b0",
  "0b0bbbbbbbbbb0b0",
  "0b000000000000b0",
  "0000000000000000",
];

const TILE_FORGE_FLOOR = [
  "1111111111111111",
  "1222221122222221",
  "1211121121111121",
  "121o121121111121",
  "1211121121111121",
  "1222221122222221",
  "1111111111111111",
  "2221122222211222",
  "1121121111211211",
  "1121121111211211",
  "11211211o1211211",
  "2221122222211222",
  "1111111111111111",
  "1222222112222221",
  "1211112112111121",
  "1111111111111111",
];

const TILE_LAVA_0 = [
  "ooLLooooLLoooooo",
  "oLyyLooLyyLooooo",
  "ooLLooooLLoooLLo",
  "ooooooooooooLyyL",
  "oooLLooooooooLLo",
  "ooLyyLoooooooooo",
  "oooLLooooLLooooo",
  "ooooooooLyyLoooo",
  "oLLooooooLLooooo",
  "LyyLoooooooooLLo",
  "oLLoooooooooLyyL",
  "oooooLLooooooLLo",
  "ooooLyyLoooooooo",
  "oooooLLoooLLoooo",
  "oooooooooLyyLooo",
  "ooLLooooooLLoooo",
];

const TILE_LAVA_1 = [
  "ooooLLooooLLoooo",
  "oooLyyLooLyyLooo",
  "ooooLLooooLLoooL",
  "ooooooooooooooLy",
  "oooooLLooooooooL",
  "ooooLyyLoooooooo",
  "oooooLLooooLLooo",
  "ooooooooooLyyLoo",
  "oooLLooooooLLooo",
  "ooLyyLoooooooooL",
  "oooLLoooooooooLy",
  "oooooooLLooooooL",
  "ooooooLyyLoooooo",
  "oooooooLLoooLLoo",
  "oooooooooooLyyLo",
  "ooooLLooooooLLoo",
];

const TILE_ARCHIVE_FLOOR = [
  "sWWWWWssWWWWWWss",
  "WwwwwWssWwwwwWss",
  "WwwwwWssWwwwwWss",
  "WwwwwWssWwwwwWss",
  "sWWWWWssWWWWWWss",
  "ssssssssssssssss",
  "WWWssWWWWWWssWWW",
  "wwWssWwwwwWssWww",
  "wwWssWwwwwWssWww",
  "wwWssWwwwwWssWww",
  "WWWssWWWWWWssWWW",
  "ssssssssssssssss",
  "sWWWWWssWWWWWWss",
  "WwwwwWssWwwwwWss",
  "WwwwwWssWwwwwWss",
  "sWWWWWssWWWWWWss",
];

const TILE_CITADEL_FLOOR = [
  "0111110011111100",
  "1vvvv1001vvvv100",
  "1v11v1001v11v100",
  "1v11v1001v11v100",
  "1vvvv1001vvvv100",
  "0000000000000000",
  "1110011111100111",
  "vv1001vvvv1001vv",
  "1v1001v11v1001v1",
  "vv1001vvvv1001vv",
  "1110011111100111",
  "0000000000000000",
  "0111110011111100",
  "1vvvv1001vvvv100",
  "1v11v1001v11v100",
  "0111110011111100",
];

const TILE_VOID_WALL = [
  "0000000000000000",
  "0vvvvvv00vvvvvv0",
  "0vVVVVv00vVVVVv0",
  "0vVmmVv00vVmmVv0",
  "0vVVVVv00vVVVVv0",
  "0000000000000000",
  "0vv0vvvvvvvv0vv0",
  "0vV0vVVmmVVv0Vv0",
  "0vV0vVmmmmVv0Vv0",
  "0vv0vVVmmVVv0vv0",
  "0000000000000000",
  "0vvvvvv00vvvvvv0",
  "0vVVVVv00vVVVVv0",
  "0vvvvvv00vvvvvv0",
  "0111111001111110",
  "0000000000000000",
];

// ---------- НОВЫЕ ВРАГИ И БОССЫ ГЛАВ 4–12 ----------
const ENEMY_GHOST_0 = [
  "................",
  ".....000000.....",
  "....0WWWWWW0....",
  "...0WWwwwwWW0...",
  "..0WWwwwwwwWW0..",
  "..0Ww00ww00wW0..",
  "..0Ww0Cww0CwW0..",
  "..0WWwwwwwwWW0..",
  "...0WWwwwwWW0...",
  "...0WWWWWWWW0...",
  "..0WW0WWWW0WW0..",
  "..0W0.0WW0.0W0..",
  "..00...00...00..",
  "................",
  "................",
  "................",
];

const ENEMY_BANDIT_0 = [
  ".....000000.....",
  "....0rrrrrr0....",
  "...0rrRRRRrr0...",
  "...0000000000...",
  "...0k00kk00k0...",
  "...0111111110...",
  "....01111110....",
  "...0bbbbbbbb0...",
  "..0bbBBBBBBbb0..",
  "..0b0BBBBBB0b0..",
  "..000BggggB000..",
  "....0bbbbbb0....",
  "....01100110....",
  "....000..000....",
  "................",
  "................",
];

const BOSS_WEREWOLF_0 = [
  "..00........00..",
  ".0220......0220.",
  ".02320000002320.",
  "..022222222220..",
  "..02R022220R20..",
  "..02222ww22220..",
  ".00222111122200.",
  "0220223333220220",
  "020.02222220.020",
  "00..02211220..00",
  "....02222220....",
  "...0220..0220...",
  "...0110..0110...",
  "...000....000...",
  "................",
  "................",
];

const ENEMY_SLIME_0 = [
  "................",
  "................",
  "................",
  ".....000000.....",
  "...00EEEEEE00...",
  "..0EEllEEEEll0..",
  ".0EEllEEEEEEEl0.",
  ".0EE00EEEE00EE0.",
  "0EEE0yEEEE0yEEE0",
  "0EEEEEEEEEEEEEE0",
  "0eeeeEEEEEEeeee0",
  ".0eeeeeeeeeeee0.",
  "..000000000000..",
  "................",
  "................",
  "................",
];

const BOSS_HYDRA_0 = [
  ".000...00...000.",
  "0TTT0.0TT0.0TTT0",
  "0TR00.0TR0.00RT0",
  ".0TT0.0TT0.0TT0.",
  "..0TT00TT00TT0..",
  "...0TTTTTTTT0...",
  "..0TTeeeeeeTT0..",
  ".0TTeEEEEEEeTT0.",
  ".0TTeEEEEEEeTT0.",
  "..0TTeeeeeeTT0..",
  "...0TTTTTTTT0...",
  "..0tt000000tt0..",
  "..0tt0....0tt0..",
  "..000......000..",
  "................",
  "................",
];

const ENEMY_BAT_0 = [
  "................",
  "................",
  ".00..........00.",
  "0vv0..0..0..0vv0",
  "0vVv00vvvv00vVv0",
  "0vVVvvvVVvvvVVv0",
  ".0vvvVRvvRVvvv0.",
  "..00vvvwwvvv00..",
  "....0vvvvvv0....",
  ".....00vv00.....",
  ".......00.......",
  "................",
  "................",
  "................",
  "................",
  "................",
];

const BOSS_MIMIC_0 = [
  "................",
  "..000000000000..",
  ".0BBBBBBBBBBBB0.",
  ".0BnnnnnnnnnnB0.",
  ".0BggggggggggB0.",
  ".00000000000000.",
  ".00w0w0w0w0w000.",
  ".00rrrrrrrrrr00.",
  ".00rrRRRRRRrr00.",
  ".00w0w0w0w0w000.",
  ".000000GG000000.",
  ".0BBBBgGGgBBBB0.",
  ".0bbbbbbbbbbbb0.",
  "..000000000000..",
  "................",
  "................",
];

const BOSS_BARON_0 = [
  "....0G0G0G0G....",
  "....0GGGGGG0....",
  "....0kkkkkk0....",
  "...0kk0kk0kk0...",
  "....0kkkkkk0....",
  "...00rrrrrr00...",
  "..0rrGGGGGGrr0..",
  ".0rrGGrrrrGGrr0.",
  ".0r0GrrrrrrG0r0.",
  ".000rrrrrrrr000.",
  "...0rrrrrrrr0...",
  "...0110..0110...",
  "...000....000...",
  "................",
  "................",
  "................",
];

const BOSS_DRAGON_0 = [
  "00............00",
  "0s0..000000..0s0",
  "0SS00SSSSSS00SS0",
  ".0SS0SSooSS0SS0.",
  "..0SSSoSSoSSS0..",
  "...0SSSSSSSS0...",
  "..00SSooooSS00..",
  ".0SSSsoooosSSS0.",
  "0SSs0SSSSSS0sSS0",
  "0s0..0SSSS0..0s0",
  "00...0SssS0...00",
  "....0ss00ss0....",
  "...0ss0..0ss0...",
  "...000....000...",
  "................",
  "................",
];

const BOSS_DEMON_0 = [
  ".00..........00.",
  ".0R0..0000..0R0.",
  "..0R00RRRR00R0..",
  "...0RRrrrrRR0...",
  "...0RryRRyrR0...",
  "...0RRRRRRRR0...",
  "..00rrwwwwrr00..",
  ".0RRrrRRRRrrRR0.",
  "0RR0rrrrrrrr0RR0",
  "0r0.0rrrrrr0.0r0",
  "00..0rr00rr0..00",
  "....0rr00rr0....",
  "...0110..0110...",
  "...000....000...",
  "................",
  "................",
];

const BOSS_KING_0 = [
  "....0C0C0C0C....",
  "....0CCCCCC0....",
  "....0vvvvvv0....",
  "...0vvCvvCvv0...",
  "....0vvvvvv0....",
  "...00VVVVVV00...",
  "..0VVCCCCCCVV0..",
  ".0VVCCmmmmCCVV0.",
  ".0V0VVVVVVVV0V0.",
  ".000VVvvvvVV000.",
  "...0VVvvvvVV0...",
  "...0vv0000vv0...",
  "...0110..0110...",
  "...000....000...",
  "................",
  "................",
];

function flipHorizontal(grid) {
  return grid.map((row) => row.split("").reverse().join(""));
}

export function generateAllPixelTextures(scene) {
  // Тайлы (Главы 1, 2, 3)
  registerTexture(scene, "tile_floor_0", TILE_FLOOR_0);
  registerTexture(scene, "tile_floor_cracked", TILE_FLOOR_CRACKED);
  registerTexture(scene, "tile_wall", TILE_WALL);
  registerTexture(scene, "tile_pillar", TILE_PILLAR);
  registerTexture(scene, "tile_carpet", TILE_CARPET);
  registerTexture(scene, "tile_altar", TILE_ALTAR);
  registerTexture(scene, "tile_grass_0", TILE_GRASS_0);
  registerTexture(scene, "tile_grass_1", TILE_GRASS_1);
  registerTexture(scene, "tile_water_0", TILE_WATER_0);
  registerTexture(scene, "tile_water_1", TILE_WATER_1);
  registerTexture(scene, "tile_dirt", TILE_DIRT);
  registerTexture(scene, "tile_wood", TILE_WOOD);
  registerTexture(scene, "tile_wood_wall", TILE_WOOD_WALL);
  registerTexture(scene, "tile_bush", TILE_BUSH);
  registerTexture(scene, "tile_cobble", TILE_COBBLE);
  registerTexture(scene, "tile_castle_wall", TILE_CASTLE_WALL);
  registerTexture(scene, "tile_royal_carpet", TILE_ROYAL_CARPET);

  // Объекты
  registerTexture(scene, "chest_closed", SPRITE_CHEST_CLOSED);
  registerTexture(scene, "chest_open", SPRITE_CHEST_OPEN);
  registerTexture(scene, "door_closed", SPRITE_DOOR_CLOSED);
  registerTexture(scene, "door_open", SPRITE_DOOR_OPEN);
  registerTexture(scene, "torch_0", SPRITE_TORCH_0);
  registerTexture(scene, "torch_1", SPRITE_TORCH_1);
  registerTexture(scene, "torch_2", SPRITE_TORCH_2);
  registerTexture(scene, "item_scroll", SPRITE_SCROLL);
  registerTexture(scene, "item_coins", SPRITE_COINS);
  registerTexture(scene, "item_key", SPRITE_KEY);
  registerTexture(scene, "item_potion", SPRITE_POTION);
  registerTexture(scene, "item_shard", SPRITE_SHARD);
  registerTexture(scene, "decor_flower", SPRITE_FLOWER);

  // Герой Арден (обычный облик)
  registerTexture(scene, "hero_idle_0", HERO_IDLE_0);
  registerTexture(scene, "hero_idle_1", HERO_IDLE_1);
  registerTexture(scene, "hero_walk_r0", HERO_WALK_R0);
  registerTexture(scene, "hero_walk_r1", HERO_WALK_R1);
  registerTexture(scene, "hero_walk_l0", flipHorizontal(HERO_WALK_R0));
  registerTexture(scene, "hero_walk_l1", flipHorizontal(HERO_WALK_R1));
  registerTexture(scene, "hero_walk_up", HERO_WALK_UP);
  registerTexture(scene, "hero_attack", HERO_ATTACK);
  registerTexture(scene, "hero_cast", HERO_CAST);
  registerTexture(scene, "hero_victory", HERO_VICTORY);

  // Герой Арден (пробуждённый золотой облик)
  const awakenedMap = { "R": "#f2c652", "r": "#c48b28", "S": "#dce6f2", "w": "#fff5bd" };
  registerTexture(scene, "hero_awakened_idle_0", HERO_IDLE_0, awakenedMap);
  registerTexture(scene, "hero_awakened_idle_1", HERO_IDLE_1, awakenedMap);
  registerTexture(scene, "hero_awakened_walk_r0", HERO_WALK_R0, awakenedMap);
  registerTexture(scene, "hero_awakened_walk_r1", HERO_WALK_R1, awakenedMap);
  registerTexture(scene, "hero_awakened_walk_l0", flipHorizontal(HERO_WALK_R0), awakenedMap);
  registerTexture(scene, "hero_awakened_walk_l1", flipHorizontal(HERO_WALK_R1), awakenedMap);
  registerTexture(scene, "hero_awakened_walk_up", HERO_WALK_UP, awakenedMap);
  registerTexture(scene, "hero_awakened_attack", HERO_ATTACK, awakenedMap);
  registerTexture(scene, "hero_awakened_cast", HERO_CAST, awakenedMap);
  registerTexture(scene, "hero_awakened_victory", HERO_VICTORY, awakenedMap);

  // Светлячок Искра
  registerTexture(scene, "iskra_0", ISKRA_0);
  registerTexture(scene, "iskra_1", ISKRA_1);

  // Враги и боссы Глав 1–3
  registerTexture(scene, "enemy_shadow_0", ENEMY_SHADOW_0);
  registerTexture(scene, "enemy_shadow_1", ENEMY_SHADOW_1);
  registerTexture(scene, "enemy_golem_0", ENEMY_SHARD_0);
  registerTexture(scene, "enemy_boss_0", BOSS_WARDEN_0);
  registerTexture(scene, "enemy_boss_1", BOSS_WARDEN_1);

  registerTexture(scene, "enemy_goblin_0", ENEMY_GOBLIN_0);
  registerTexture(scene, "enemy_wolf_0", ENEMY_WOLF_0);
  registerTexture(scene, "enemy_troll_0", BOSS_TROLL_0);
  registerTexture(scene, "enemy_troll_1", BOSS_TROLL_1);

  registerTexture(scene, "enemy_guard_0", ENEMY_GUARD_0);
  registerTexture(scene, "enemy_gargoyle_0", ENEMY_GARGOYLE_0);
  registerTexture(scene, "enemy_sphinx_0", BOSS_SPHINX_0);
  registerTexture(scene, "enemy_sphinx_1", BOSS_SPHINX_1);

  // Тайлы Глав 5–12
  registerTexture(scene, "tile_swamp_0", TILE_SWAMP_0);
  registerTexture(scene, "tile_swamp_1", TILE_SWAMP_1);
  registerTexture(scene, "tile_moss", TILE_MOSS);
  registerTexture(scene, "tile_cave_floor", TILE_CAVE_FLOOR);
  registerTexture(scene, "tile_cave_wall", TILE_CAVE_WALL);
  registerTexture(scene, "tile_bookshelf", TILE_BOOKSHELF);
  registerTexture(scene, "tile_market_floor", TILE_MARKET_FLOOR);
  registerTexture(scene, "tile_market_stall", TILE_MARKET_STALL);
  registerTexture(scene, "tile_forge_floor", TILE_FORGE_FLOOR);
  registerTexture(scene, "tile_lava_0", TILE_LAVA_0);
  registerTexture(scene, "tile_lava_1", TILE_LAVA_1);
  registerTexture(scene, "tile_archive_floor", TILE_ARCHIVE_FLOOR);
  registerTexture(scene, "tile_citadel_floor", TILE_CITADEL_FLOOR);
  registerTexture(scene, "tile_void_wall", TILE_VOID_WALL);

  // Враги и боссы Глав 4–12
  registerTexture(scene, "enemy_ghost_0", ENEMY_GHOST_0);
  registerTexture(scene, "enemy_bandit_0", ENEMY_BANDIT_0);
  registerTexture(scene, "enemy_werewolf_0", BOSS_WEREWOLF_0);
  registerTexture(scene, "enemy_slime_0", ENEMY_SLIME_0);
  registerTexture(scene, "enemy_hydra_0", BOSS_HYDRA_0);
  registerTexture(scene, "enemy_bat_0", ENEMY_BAT_0);
  registerTexture(scene, "enemy_mimic_0", BOSS_MIMIC_0);
  registerTexture(scene, "enemy_baron_0", BOSS_BARON_0);
  registerTexture(scene, "enemy_dragon_0", BOSS_DRAGON_0);
  registerTexture(scene, "enemy_demon_0", BOSS_DEMON_0);
  registerTexture(scene, "enemy_king_0", BOSS_KING_0);


  // Частица и тень
  if (!scene.textures.exists("particle_dot")) {
    const c = document.createElement("canvas");
    c.width = 4;
    c.height = 4;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(1, 0, 2, 4);
    ctx.fillRect(0, 1, 4, 2);
    scene.textures.addCanvas("particle_dot", c);
  }
  if (!scene.textures.exists("shadow_oval")) {
    const c = document.createElement("canvas");
    c.width = 16;
    c.height = 8;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "rgba(0,0,0,0.42)";
    ctx.fillRect(3, 2, 10, 4);
    ctx.fillRect(5, 1, 6, 6);
    scene.textures.addCanvas("shadow_oval", c);
  }
}
