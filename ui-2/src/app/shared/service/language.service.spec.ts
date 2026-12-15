import { PlatformLocation } from '@angular/common'
import { TestBed } from '@angular/core/testing'
import { LanguageService } from './language.service'
import { WindowLocationService } from './window-location.service'

describe('LanguageService', () => {
  let service: LanguageService
  let windowLocationService: jasmine.SpyObj<WindowLocationService>
  let platformLocation: jasmine.SpyObj<PlatformLocation>

  beforeEach(() => {
    platformLocation = jasmine.createSpyObj<PlatformLocation>('PlatformLocation', ['getBaseHrefFromDOM'])
    platformLocation.getBaseHrefFromDOM.and.returnValue('/en/')
    const windowLocationServiceSpy = jasmine.createSpyObj('WindowLocationService', [
      'getWindowLocationOrigin',
      'getWindowLocationPathname',
      'getWindowLocationHref',
      'updateWindowLocation',
    ])
    TestBed.configureTestingModule({
      providers: [
        { provide: WindowLocationService, useValue: windowLocationServiceSpy },
        { provide: PlatformLocation, useValue: platformLocation },
      ],
    })
    windowLocationService = TestBed.inject(WindowLocationService) as jasmine.SpyObj<WindowLocationService>
    service = TestBed.inject(LanguageService)
  })

  it('should be created', () => {
    expect(service).toBeTruthy()
  })

  it('should add locale when missing', () => {
    windowLocationService.getWindowLocationHref.and.returnValue('http://example.com/test-path')
    windowLocationService.getWindowLocationOrigin.and.returnValue('http://example.com')
    windowLocationService.getWindowLocationPathname.and.returnValue('/test-path')

    service.updateLanguageCodeInUrl('en')
    expect(windowLocationService.updateWindowLocation).toHaveBeenCalledWith('http://example.com/en/test-path')
  })

  it('should replace locale if different one is present', () => {
    windowLocationService.getWindowLocationHref.and.returnValue('http://example.com/es/test-path/')
    windowLocationService.getWindowLocationOrigin.and.returnValue('http://example.com')
    windowLocationService.getWindowLocationPathname.and.returnValue('/es/test-path')

    service.updateLanguageCodeInUrl('en')
    expect(windowLocationService.updateWindowLocation).toHaveBeenCalledWith('http://example.com/en/test-path')
  })

  it('url should remain the same if locale is matched', () => {
    windowLocationService.getWindowLocationHref.and.returnValue('http://example.com/fr/test-path/')
    windowLocationService.getWindowLocationOrigin.and.returnValue('http://example.com')
    windowLocationService.getWindowLocationPathname.and.returnValue('/fr/test-path')

    service.updateLanguageCodeInUrl('fr')
    expect(windowLocationService.updateWindowLocation).toHaveBeenCalledTimes(0)
  })

  it('should switch locales on localhost when serving a localized build', () => {
    windowLocationService.getWindowLocationOrigin.and.returnValue('http://localhost:8091')
    windowLocationService.getWindowLocationPathname.and.returnValue('/en/test-path')

    service.updateLanguageCodeInUrl('fr')
    expect(windowLocationService.updateWindowLocation).toHaveBeenCalledWith('http://localhost:8091/fr/test-path')
  })

  for (const pathname of ['/404', '/en/404']) {
    it(`should not redirect ${pathname} when serving a root-based development build`, () => {
      platformLocation.getBaseHrefFromDOM.and.returnValue('/')
      windowLocationService.getWindowLocationOrigin.and.returnValue('http://localhost:4200')
      windowLocationService.getWindowLocationPathname.and.returnValue(pathname)

      service.updateLanguageCodeInUrl('fr')
      expect(windowLocationService.updateWindowLocation).not.toHaveBeenCalled()
    })
  }
})
