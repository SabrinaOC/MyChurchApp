import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { PopoverController } from '@ionic/angular';
import { Book } from 'src/app/services/api/models';
import { CoreProvider } from 'src/app/services/core';

@Component({
  selector: 'app-simple-verse-selector',
  templateUrl: './simple-verse-selector.component.html',
  styleUrls: ['./simple-verse-selector.component.scss'],
})
export class SimpleVerseSelectorComponent {

  @Input() public justBook: boolean = false;
  @Input() public justChapter: boolean = false;
  @Input() public justVerse: boolean = false;
  
  private allOldTestament: Book[] = [];
  private allNewTestament: Book[] = [];

  oldTestamentBooks: Book[] = [];
  newTestamentBooks: Book[] = [];

  searchTerm: string = '';
  selectedBook: Book | undefined;

  chapters: number = 0;
  selectedChapter: number = 0;
  selectedVerse: number = 0;
  selectedRange: number = 0;

  chapterVerses: number = 0;

  @Output() public verse: EventEmitter<any> = new EventEmitter();

  constructor(public core: CoreProvider, private popoverCtrl: PopoverController) {
    const ntStartIndex = this.core.bookList.findIndex(b => this.core.normalizeText(b.name!) === 'mateo');

    this.allOldTestament = this.core.bookList.slice(0, ntStartIndex);
    this.allNewTestament = this.core.bookList.slice(ntStartIndex);

    this.oldTestamentBooks = [...this.allOldTestament];
    this.newTestamentBooks = [...this.allNewTestament];
  }

  filterOptions() {
    const term = this.core.normalizeText(this.searchTerm);

    this.oldTestamentBooks = this.allOldTestament.filter(book =>
      this.core.normalizeText(book.name!).includes(term)
    );

    this.newTestamentBooks = this.allNewTestament.filter(book =>
      this.core.normalizeText(book.name!).includes(term)
    );
  }

  selectBook(book: Book) {
    this.selectedBook = book;
    this.searchTerm = book.name ?? ''; // Show selected value at toolbar
    this.chapters = this.core.bible.getChapterCount(this.selectedBook.name!) ?? 0;

    if (this.justBook) {
      this.chooseVerse();
    }
  }

  selectChapter(chapter: number) {
    this.selectedChapter = chapter;

    if (this.justChapter) {
      this.chooseVerse();
    } else {
      this.chapterVerses = this.core.bible.getVerses(this.selectedBook!.name!, this.selectedChapter) ?? 0;
    }
  }

  selectVerse(verse: number) {
    this.selectedVerse = verse;

    //If the selectedVerse is the last of the chapter, exit
    if (verse == this.chapterVerses || this.justVerse) {
      this.chooseVerse();
    }
  }

  selectRange(range: number) {
    this.selectedRange = range;
    this.chooseVerse();
  }

  generateRange(start: number, end: number): number[] {
    return Array.from({ length: end - start }, (_, i) => i + start + 1);
  }

  /**
   * 
   * @param justChapter To choose direcly a chapter from HTML event skip
   */
  chooseVerse(justChapter: boolean = false) {
    let verse: string | Book = "";
    
    if (this.justBook) {
      verse = this.selectedBook!;
    } else if (this.justChapter || justChapter) {      
      verse = `${this.selectedBook?.name} ${this.selectedChapter}`;
    } else {
      verse = `${this.selectedBook?.name} ${this.selectedChapter}:${this.selectedVerse}${this.selectedRange === 0 ? "" : "-" + this.selectedRange}`;
    }

    this.popoverCtrl.dismiss(verse);
  }
}
