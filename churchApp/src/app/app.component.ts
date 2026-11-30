import { ChangeDetectorRef, Component } from '@angular/core';
import { initializeApp } from "firebase/app";
import { environment } from 'src/environments/environment';
import { AlertController, Platform } from '@ionic/angular';
import { App } from '@capacitor/app';
import { CoreProvider } from './services/core';
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import { Router } from '@angular/router';
import { Book } from './services/api/models';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { filter } from 'rxjs';
import { Capacitor } from '@capacitor/core';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
})
export class AppComponent {
  accountPages = [
    {
      title: 'Gestión contenido',
      url: '/add-message',
      ionicIcon: 'lock-closed-outline',
    },
    {
      title: 'Configuración',
      url: '/settings',
      ionicIcon: 'settings-outline',
    },
  ];

  miniAudioPlayerPages: string[] = ["/message-list", "/bible-reference"]

  version!: string;

  constructor(
    private platform: Platform,
    public core: CoreProvider,
    private alrtCtrl: AlertController,
    private cdRef: ChangeDetectorRef,
    public router: Router,
    private swUpdate: SwUpdate
  ) {
    this.checkForANewVersion();

    this.initBackButton();

    this.core.api.book.getAllBooks().subscribe({
      next: (books: any) => {
        this.core.bookList = books.bookList;
      },
      error: (err: any) => {
        const books = core.bible.getAllBibleBooks();
        var bibleBooks: Book[] = [];

        books.forEach(element => {
          bibleBooks.push({name: element, description: "Libro cargado desde la función sin conexión"})
        });
        this.core.bookList = bibleBooks;
      }
    })
    this.core.api.speaker.getAllSpeakers().subscribe({
      next: (speakers: any) => {
        this.core.speakerList = speakers.speakerList;
      }
    })
    this.core.api.messageType.getMessageTypes().subscribe({
      next: (msgTypes: any) => {
        this.core.messageTypeList = msgTypes.messageTypeList;
      }
    })

    // Initialize Firebase
    initializeApp(environment.firebaseConfig);

    this.core.settings.loadSettings();

    if (Capacitor.isNativePlatform()) {
      App.getInfo().then(res => {
        this.version = res.version;
      });
    } else {
      this.version = environment.version;
    }

    this.core.isAuthUser = localStorage.getItem('USER_CREDENTIALS') ? true : false;

    this.core.bible.lastChapterRead = localStorage.getItem('lastChapterRead') || "Génesis 1";
  }

  checkForANewVersion() {
    if (this.swUpdate.isEnabled) {
      this.swUpdate.versionUpdates
        .pipe(filter((evt): evt is VersionReadyEvent => evt.type === 'VERSION_READY'))
        .subscribe(async () => {
          const toast = await this.core.toastCtrl.create({
            message: 'Hay una nueva versión disponible.',
            buttons: [
              {
                text: 'Actualizar',
                handler: () => document.location.reload()
              }
            ]
          });
          await toast.present();
        });
    }
  }

  initBackButton() {
      this.platform.backButton.subscribeWithPriority(10, async () => {
        
        const unAlertAbierto = await this.alrtCtrl.getTop();
        if (unAlertAbierto) {
          return;
        }
        
        if (this.router.url === '/message-list') {
          var alert = await this.alrtCtrl.create({
            header: "Confirmación",
            message: "¿Desea salir de la aplicación?",
            buttons: [
              {
                text: "No",
                role: "cancel",
                handler: () => { }
              },
              {
                text: "Sí",
                role: 'confirm',
                handler: () => {
                  App.exitApp();
                }
              },
            ]
          });
        
        await alert.present();

      } else {
        window.history.back();
      }
    });
  }

  checkIfPermissionNeeded() {
    if(!localStorage.getItem('USER_CREDENTIALS')){
      this.checkPass()
    }
  }

  async checkPass(): Promise<void> {
    let alert = await this.alrtCtrl.create({
      header: 'Autorización',
      cssClass: 'alert-inputs-blancos',
      inputs: [
        {
          type: 'email',
          label: 'Introduce el email autorizado',
          placeholder: 'Email'
        },
        {
          type: 'password',
          label: 'Introduce contraseña',
          placeholder: 'Contraseña'
        }
      ],
      buttons: [
        {
          text: 'Salir',
          role: 'cancel'
        },
        {
          text: 'Aceptar',
          handler: (e) => {
            let email = e[0]
            let password = e[1]
            // Initialize Firebase
            let auth = getAuth();
            signInWithEmailAndPassword(auth, email, password)
            .then((userCredential: { user: any; }) => {
              // Signed in 
              const user = userCredential.user;
              // console.log('logado. Usuario => ', user)
              localStorage.setItem('USER_CREDENTIALS', user.accessToken)
            })
            .catch((error: { code: any; message: any; }) => {
              // const errorCode = error.code;
              // const errorMessage = error.message;
              this.incorrectCredentialsModal()
            });
          }
        }
      ],
      backdropDismiss: false
    })

    alert.present()
  }

  async incorrectCredentialsModal() {
    let alert = await this.alrtCtrl.create({
      header: 'No autorizado',
      message: 'Usuario no autorizado. ¿Volver a introducir credenciales?',
      buttons: [
        {
          text: 'Aceptar',
          handler: () => {
            this.checkPass();
          }
        },
        {
          text: 'Salir',
          role: 'cancel'
        }
      ],
      backdropDismiss: false
    });

    alert.present();
  }

  closeAudioPlayer() {
    this.core.audio.selectMessage(null);
    this.cdRef.detectChanges(); //Force detecting changes
  }

  markAsListenedMessage(event: any) {
    event.preventDefault();
    this.core.audio.markAsListened(this.core.audio.selectedMessage!, event);
  }

  async tabBarNavigate(url: string) {
    if (await this.core.menuCtrl.isOpen()) {
      this.core.menuCtrl.close();
    }
    
    this.router.navigate([url]);
  }
}
