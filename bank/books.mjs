// Page numbers refer to the printed editions. Only reviewed paragraphs are eligible.
export const books = {
  7: {
    book: 'isachenkova-7-2022',
    edition: 'Л. А. Исаченкова, Е. В. Громыко, Ю. Д. Лещинский, под ред. Л. А. Исаченковой. Физика, 7 класс. 2-е изд., пересмотренное и дополненное. Минск, Народная асвета, 2022',
    isbn: '978-985-03-3804-4',
    contents: 'https://gdz.by/7-klass/fizika/isachenkova',
    starts: [1, 8, 14, 28, 36],
    chapters: ['Физические методы познания природы', 'Строение вещества', 'Движение и силы', 'Давление', 'Работа. Мощность. Энергия'],
    pages: [6, 8, 11, 14, 18, 21, 24, 30, 34, 37, 40, 43, 46, 50, 52, 55, 59, 64, 68, 71, 76, 79, 82, 85, 87, 91, 95, 100, 105, 108, 110, 114, 119, 121, 126, 132, 136, 140, 144, 147, 149, 153],
    reviewed: Array.from({ length: 27 }, (_,i) => i+1),
    optional: []
  },
  10: {
    book: 'gromyko-10-2019',
    edition: 'Е. В. Громыко, В. И. Зенькович, А. А. Луцевич, И. Э. Слесарь. Физика, 10 класс. Минск, Адукацыя і выхаванне, 2019',
    isbn: '978-985-599-140-4',
    contents: 'https://gdz.by/10-klass/fizika/gromyko',
    starts: [1, 11, 16, 25, 27, 34],
    chapters: ['Основы молекулярно-кинетической теории', 'Основы термодинамики', 'Электростатика', 'Постоянный электрический ток', 'Магнитное поле и электромагнитная индукция', 'Электрический ток в различных средах'],
    pages: [7, 13, 18, 24, 31, 36, 49, 56, 59, 63, 71, 77, 83, 91, 98, 112, 117, 124, 126, 132, 134, 141, 146, 153, 165, 168, 175, 180, 186, 191, 197, 201, 206, 217, 220, 224, 229],
    reviewed: Array.from({ length: 37 }, (_,i) => i+1),
    optional: []
  },
  11: {
    book: 'zhilko-11-2021',
    edition: 'В. В. Жилко, Л. Г. Маркович, А. А. Сокольский. Физика, 11 класс. Минск, Народная асвета, 2021',
    isbn: '978-985-03-3623-1',
    contents: 'https://gdz.by/11-klass/fizika/zhilko',
    starts: [1, 7, 14, 24, 27, 30, 35, 45],
    chapters: ['Механические колебания и волны', 'Электромагнитные колебания и волны',
      'Оптика', 'Относительность', 'Фотоны и действие света', 'Физика атома',
      'Ядро и элементарные частицы', 'Физическая картина мира'],
    pages: [5,14,21,26,32,39, 51,59,65,68,71,74,81, 88,94,102,110,114,121,127,130,139,141,
      151,155,158, 163,169,177, 183,188,195,199,203, 208,214,220,224,232,235,241,246,251,258, 266],
    reviewed: Array.from({ length: 45 }, (_,i) => i+1),
    optional: []
  }
};

export function locate(grade, p) {
  const b = books[grade];
  if (!b || !Number.isInteger(p) || !b.pages[p - 1]) throw new RangeError('Unknown paragraph: ' + grade + '/' + p);
  const chapter = b.starts.filter(n => n <= p).length;
  return {
    grade, book: b.book, edition: b.edition, isbn: b.isbn,
    chapter, chapterTitle: b.chapters[chapter - 1], p, page: b.pages[p - 1],
    status: !b.reviewed.includes(p) ? 'hold' : b.optional.includes(p) ? 'optional' : 'verified'
  };
}
