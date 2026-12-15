import { PlatformLocation } from '@angular/common'
import { Injectable, inject } from '@angular/core'
import { Observable, of } from 'rxjs'
import { WindowLocationService } from './window-location.service'

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private windowLocationService = inject(WindowLocationService)
  private platformLocation = inject(PlatformLocation)

  private languages: { [langCode: string]: { name: string } } = {
    en: { name: 'English' },
    es: { name: 'Español' },
    fr: { name: 'Français' },
    ja: { name: '日本語' },
    'zh-TW': { name: '繁體中文' },
    'zh-CN': { name: '简体中文' },
    cs: { name: 'Čeština' },
    it: { name: 'Italiano' },
    ko: { name: '한국어' },
    pt: { name: 'Português' },
    ru: { name: 'Pусский' },
  }

  getAllLanguages(): { [langCode: string]: { name: string } } {
    return this.languages
  }

  updateLanguageCodeInUrl(langCode: string) {
    const baseHref = this.platformLocation.getBaseHrefFromDOM()
    if (!Object.keys(this.languages).some((language) => baseHref === '/' + language + '/')) {
      return
    }

    const currentLang = this.getLanguageCodeFromUrl()
    if (currentLang == langCode) {
      // current locale is correct
      return
    }

    // something has to be done
    if (currentLang == null) {
      // add langCode to url
      this.windowLocationService.updateWindowLocation(
        this.windowLocationService.getWindowLocationOrigin() +
          '/' +
          langCode +
          this.windowLocationService.getWindowLocationPathname()
      )
    } else {
      // remove current lang code and replace with users lang
      this.windowLocationService.updateWindowLocation(
        this.windowLocationService.getWindowLocationOrigin() +
          this.windowLocationService.getWindowLocationPathname().replace(currentLang, langCode)
      )
    }
  }

  getLanguageCodeFromUrl() {
    let code: string | null = null
    Object.keys(this.getAllLanguages()).forEach((langCode: string) => {
      if (this.windowLocationService.getWindowLocationPathname().includes('/' + langCode + '/')) {
        code = langCode
        return
      }
    })
    return code
  }
}
