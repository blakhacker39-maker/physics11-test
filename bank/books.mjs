// Page numbers refer to the printed editions. Only reviewed paragraphs are eligible.
export const books = {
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
    reviewed: Array.from({ length: 13 }, (_,i) => i+1),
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
