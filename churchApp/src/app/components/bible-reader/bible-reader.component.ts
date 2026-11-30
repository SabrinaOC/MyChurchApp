import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, Input, OnDestroy, OnInit, QueryList, ViewChild, ViewChildren } from '@angular/core';
import { CoreProvider } from 'src/app/services/core';
import { SimpleVerseSelectorComponent } from '../simple-verse-selector/simple-verse-selector.component';
import { IonContent, ViewDidEnter, ViewDidLeave, ViewWillLeave } from '@ionic/angular';
import { NavigationEnd, Router } from '@angular/router';
import { KeepAwake } from '@capacitor-community/keep-awake';
import { VerseHistoryModalComponent } from '../verse-history-modal/verse-history-modal.component';

@Component({
  selector: 'app-bible-reader',
  templateUrl: './bible-reader.component.html',
  styleUrls: ['./bible-reader.component.scss'],
})
export class BibleReaderComponent implements AfterViewInit, OnInit, OnDestroy, ViewDidLeave {

  @ViewChild("chapterBadge") chapterBadge!: ElementRef<HTMLElement>;
  @ViewChildren(IonContent) contents!: QueryList<IonContent>;
  content!: IonContent;

  private _verse: string | undefined;

  @Input()
  set verse(value: string | undefined) {
    if (this._verse && this._verse.includes(':') && value === this.chapter) {
      if (value && !value.includes(':')) {
        return;
      }
    }

    this._verse = value;
    if (value) {
      this.setText(value);
    }
  }
  get verse() {
    return this._verse;
  }

  /**
   * AsPage means that the component will be open navigating with ion-tab-bar. 
   * If it's false, we are just consulting a verse from ShowVersesComponent
   */
  @Input() public asPage: boolean = false;

  text: string = "";
  book: string = "";
  chapter: string = "";
  chapterNumber: string = "";

  constructor(public core: CoreProvider, private cdRef: ChangeDetectorRef, public router: Router) { }

  ionViewDidLeave(): void {
    if (!this.core.showTabBar$.value) {
      this.core.showTabBar$.next(true);
    }
  }

  async ngOnInit() {
    if (this.core.settings.awakeScreenOnBible) {
      try {
        await KeepAwake.keepAwake();
      } catch (e) {
        console.log("Error al intentar mantener la pantalla encendida", e);

      }
    }

    //Subscribe router events to detect when navigating to showTabBar back
    this.router.events.subscribe((e) => {
      if (!this.core.showTabBar$.value) {
        this.core.showTabBar$.next(true);
      }
    })
  }

  async ngOnDestroy() {
    try {
      await KeepAwake.allowSleep();
    } catch (e) {
      console.error("Error al desactivar KeepAwake", e);
    }
  }

  ngAfterViewInit() {
    this.content = this.contents.last;
  }


  setText(verse: string) {
    const { book, chapter, verseStart, verseEnd } = this.parseVerseReference(verse);
    // console.log(book, chapter, verseStart, verseEnd);

    this.text = this.core.bible.getFullChapterText(book, chapter, parseInt(verseStart), parseInt(verseEnd))!;

    this.chapter = `${book} ${chapter}`;
    this.chapterNumber = chapter;
    this.book = book;
    //If the component is opened as page, save chapter
    if (this.asPage) {
      this.core.bible.lastChapterRead = this.chapter;
      localStorage.setItem("lastChapterRead", this.core.bible.lastChapterRead);
    }

    // If there is a verseStart, we'll navigate to find it easily
    if (verseStart) {
      setTimeout(async () => {
        const elements = document.getElementsByClassName("underlineVerse");

        if (elements.length > 0) {
          const element = elements[0];
          const domRect = element.getBoundingClientRect();

          // Get the native scroll element
          const scrollElement = await this.content.getScrollElement();
          // Calc the absolute Y position
          const absoluteY = scrollElement.scrollTop + domRect.y;
          // Calc offset to center it on the screen
          const centerOffset = window.innerHeight / 2;

          this.content.scrollToPoint(0, absoluteY - centerOffset + 120, 500);
        }
      }, 500);
    } else {
      if (this.content) {
        this.content.scrollToTop(500);
      }
    }

    this.badgeAnimation();
  }


  parseVerseReference(ref: string) {
    const regex = /^(\d?\s?[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+(?:\s[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)*)\s+(\d+)(?::(\d+)(?:-(\d+))?)?$/;

    const match = ref.trim().match(regex);

    if (!match) {
      throw new Error("Referencia bíblica inválida: " + ref);
    }

    return {
      book: match[1].trim(),
      chapter: match[2],
      verseStart: match[3],
      verseEnd: match[4] ?? match[3]
    };
  }

  async showSimpleVerseSelector(e: any) {
    const popover = await this.core.popoverCtrl.create({
      component: SimpleVerseSelectorComponent,
      translucent: true,
      cssClass: ['verse-selector-popover', 'transparentPopover'],
      event: e,
      alignment: 'center',
      side: 'top',
      componentProps: { justVerse: true },
      arrow: false
    });

    await popover.present();

    const { data } = await popover.onDidDismiss();
    if (data) {
      this.content.scrollToTop(0);
      this.verse = data;
      this.core.bible.addNewSearchedVerse(data);
    }

  }

  getAdjacentChapter(direction: 'next' | 'prev' = 'next') {
    const splitIndex = this.verse?.search(/\s\d/);

    const verse = this.core.bible.getAdjacentChapter(this.verse?.substring(0, splitIndex)!, parseInt(this.verse?.substring(splitIndex!, this.verse.length)!), direction);

    if (verse) this.verse = verse;
  }

  badgeAnimation() {
    if (this.chapterBadge) {
      this.chapterBadge.nativeElement?.classList.add("zoomInOutElement");

      setTimeout(() => {
        this.chapterBadge.nativeElement?.classList.remove("zoomInOutElement");
      }, 800);
    }
  }

  closeAudioPlayer() {
    this.core.audio.selectMessage(null);
    this.cdRef.detectChanges(); //Force detecting changes
  }

  markAsListenedMessage(event: any) {
    event.preventDefault();
    this.core.audio.markAsListened(this.core.audio.selectedMessage!, event);
  }

  // Direction variables
  lastY = 0;
  scrollThreshold = 10; // Little margin to avoid tremors

  onScroll(event: any) {
    // Get vertical position
    const currentY = event.detail.scrollTop;

    // At the top, always show tab bar
    if (currentY < 50) {
      this.core.setTabsVisibility(true);
      this.lastY = currentY;
      return;
    }

    // Ingnore scroll rebounds on IOS
    if (currentY < 0) return;

    // Direction login
    const diff = currentY - this.lastY;

    if (Math.abs(diff) > this.scrollThreshold) {
      if (diff > 0) {
        // SCROLL DOWN - Hide
        this.core.setTabsVisibility(false);
      } else {
        // SCROLL UP - Show
        this.core.setTabsVisibility(true);
      }
      this.lastY = currentY;
    }
  }

  async openVerseHistoryModal() {
    const modal = await this.core.modalCtrl.create({
      component: VerseHistoryModalComponent,
      componentProps: { }
    });
    modal.onDidDismiss().then(d => {
      // if (d.data) { }
    });
    await modal.present();

    const { data } = await modal.onDidDismiss();
    if (data) {
      if (this.verse === data) return;
      
      this.content.scrollToTop(0);
      this.verse = data;
      this.core.bible.addNewSearchedVerse(data);
    }
  }
}
