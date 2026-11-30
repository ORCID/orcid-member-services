import { ComponentFixture, TestBed } from '@angular/core/testing'
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core'
import { ActivatedRoute, convertToParamMap, Router, RouterModule } from '@angular/router'
import { of, throwError } from 'rxjs'
import { AlertMessage, AlertType } from '../app.constants'
import { AlertService } from '../shared/service/alert.service'
import { ProductionCredentialsApplyComponent } from './production-credentials-apply.component'
import { ApiCredentialsService } from './service/api-credentials.service'

type ProductionCredentialsApplyComponentInternals = {
  showRedirectUris: () => boolean
}

const internals = (component: ProductionCredentialsApplyComponent): ProductionCredentialsApplyComponentInternals =>
  component as unknown as ProductionCredentialsApplyComponentInternals

describe('ProductionCredentialsApplyComponent', () => {
  let component: ProductionCredentialsApplyComponent
  let fixture: ComponentFixture<ProductionCredentialsApplyComponent>
  let router: Router
  let alertService: jasmine.SpyObj<AlertService>
  let apiCredentialsService: jasmine.SpyObj<ApiCredentialsService>

  beforeEach(() => {
    const alertServiceSpy = jasmine.createSpyObj('AlertService', ['broadcast'])
    const apiCredentialsServiceSpy = jasmine.createSpyObj('ApiCredentialsService', [
      'submitProductionCredentialsApplication',
    ])
    apiCredentialsServiceSpy.submitProductionCredentialsApplication.and.returnValue(of(void 0))

    TestBed.configureTestingModule({
      imports: [RouterModule.forRoot([]), ProductionCredentialsApplyComponent],
      providers: [
        { provide: AlertService, useValue: alertServiceSpy },
        { provide: ApiCredentialsService, useValue: apiCredentialsServiceSpy },
        {
          provide: ActivatedRoute,
          useValue: { parent: { snapshot: { paramMap: convertToParamMap({ memberId: 'memberId' }) } } },
        },
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    })
    router = TestBed.inject(Router)
    spyOn(router, 'navigate')
    alertService = TestBed.inject(AlertService) as jasmine.SpyObj<AlertService>
    apiCredentialsService = TestBed.inject(ApiCredentialsService) as jasmine.SpyObj<ApiCredentialsService>
    fixture = TestBed.createComponent(ProductionCredentialsApplyComponent)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should create with an invalid form', () => {
    expect(component).toBeTruthy()
    expect(component.applyForm.invalid).toBeTrue()
  })

  it('should hide and un-require redirectUris when authenticateOrcidIds is NO', () => {
    component.applyForm.controls.authenticateOrcidIds.setValue('NO')
    fixture.detectChanges()

    expect(internals(component).showRedirectUris()).toBeFalse()
    expect(component.applyForm.controls.redirectUris.errors).toBeNull()
    expect(fixture.nativeElement.querySelector('#field_redirectUris')).toBeNull()
  })

  it('should show and require redirectUris when authenticateOrcidIds is YES', () => {
    component.applyForm.controls.authenticateOrcidIds.setValue('YES')
    fixture.detectChanges()

    expect(internals(component).showRedirectUris()).toBeTrue()
    expect(component.applyForm.controls.redirectUris.hasError('required')).toBeTrue()
    expect(fixture.nativeElement.querySelector('#field_redirectUris')).not.toBeNull()
  })

  it('should not navigate and should mark all as touched when save() is called on an invalid form', () => {
    component.save()

    expect(router.navigate).not.toHaveBeenCalled()
    expect(component.applyForm.controls.displayName.touched).toBeTrue()
  })

  it('should submit the mapped form data, then broadcast a toast and navigate to the list', () => {
    component.applyForm.setValue({
      integrationType: 'IN_HOUSE',
      authenticateOrcidIds: 'YES',
      displayName: 'My App',
      homepageUrl: 'https://example.org',
      description: 'A test integration',
      redirectUris: 'https://example.org/callback',
      notes: null,
    })

    component.save()

    expect(apiCredentialsService.submitProductionCredentialsApplication).toHaveBeenCalledWith({
      systemIntegrationType: 'IN_HOUSE',
      authenticateIdsAnswer: 'YES',
      integrationDisplayName: 'My App',
      integrationHomepageUrl: 'https://example.org',
      integrationDescription: 'A test integration',
      redirectUris: ['https://example.org/callback'],
    })
    expect(alertService.broadcast).toHaveBeenCalledWith(AlertType.TOAST, AlertMessage.API_CREDENTIAL_APPLICATION_SUBMITTED)
    expect(router.navigate).toHaveBeenCalledWith(['/api-credentials', 'memberId'])
  })

  it('should show an invalid URL message for the homepage and block submission', () => {
    component.applyForm.controls.homepageUrl.setValue('example.org')
    component.applyForm.controls.homepageUrl.markAsTouched()
    fixture.detectChanges()

    expect(component.applyForm.controls.homepageUrl.hasError('invalidUrl')).toBeTrue()
    expect(fixture.nativeElement.querySelector('#field_homepageUrl ~ small').textContent).toContain(
      'valid URL starting with http'
    )
    component.save()
    expect(apiCredentialsService.submitProductionCredentialsApplication).not.toHaveBeenCalled()
  })

  it('should show the required message, not the invalid message, for an empty homepage', () => {
    component.applyForm.controls.homepageUrl.markAsTouched()
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelector('#field_homepageUrl ~ small').textContent).toContain('required')
  })

  it('should list the invalid redirect URIs and block submission', () => {
    component.applyForm.controls.authenticateOrcidIds.setValue('YES')
    component.applyForm.controls.redirectUris.setValue('https://example.org/cb\nnot-a-uri\nmyapp://x')
    component.applyForm.controls.redirectUris.markAsTouched()
    fixture.detectChanges()

    const errorText = fixture.nativeElement.textContent as string
    expect(component.applyForm.controls.redirectUris.hasError('invalidRedirectUris')).toBeTrue()
    expect(errorText).toContain('not-a-uri')
    expect(errorText).toContain('myapp://x')
    component.save()
    expect(apiCredentialsService.submitProductionCredentialsApplication).not.toHaveBeenCalled()
  })

  it('should not validate redirect URIs when authenticateOrcidIds is NO', () => {
    component.applyForm.controls.authenticateOrcidIds.setValue('NO')

    expect(component.applyForm.controls.redirectUris.errors).toBeNull()
  })

  it('should validate redirect URIs again after switching back to YES', () => {
    component.applyForm.controls.authenticateOrcidIds.setValue('NO')
    component.applyForm.controls.authenticateOrcidIds.setValue('YES')
    component.applyForm.controls.redirectUris.setValue('bad')

    expect(component.applyForm.controls.redirectUris.hasError('invalidRedirectUris')).toBeTrue()
  })

  it('should leave the user on the form and show an error when submission fails', () => {
    apiCredentialsService.submitProductionCredentialsApplication.and.returnValue(
      throwError(() => new Error('The service is unavailable'))
    )
    component.applyForm.setValue({
      integrationType: 'VENDOR',
      authenticateOrcidIds: 'NO',
      displayName: 'My App',
      homepageUrl: 'https://example.org',
      description: 'A test integration',
      redirectUris: null,
      notes: null,
    })

    component.save()

    expect(alertService.broadcast).toHaveBeenCalledWith(AlertType.TOAST, AlertMessage.API_CREDENTIAL_APPLICATION_ERROR)
    expect(router.navigate).not.toHaveBeenCalled()
  })

  it('should not show intro paragraphs under the section and question headings', () => {
    const text = fixture.nativeElement.textContent as string

    expect(text).not.toContain('Provide a few details about your integration')
    expect(text).not.toContain('What type of system integration are these credentials for?')
    expect(text).not.toContain('Let us know whether users will authenticate')
    expect(text).not.toContain('Provide the details that will identify your client integration.')
  })

  it('should show the CSP list link on its own line with an external link icon', () => {
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('.csp-list-link')

    expect(link.textContent?.trim()).toBe('View ORCID Certified Service Providers')
    expect(link.href).toBe(
      'https://info.orcid.org/vendors-and-service-providers/orcid-certified-service-providers-list/'
    )
    expect(link.target).toBe('_blank')
    expect(link.closest('.form-check')).toBeNull()
    expect(link.querySelector('fa-icon')).not.toBeNull()
  })

  it('should show supporting copy under the display name label', () => {
    const help: HTMLElement = fixture.nativeElement.querySelector('#field_displayName_help')
    const input: HTMLInputElement = fixture.nativeElement.querySelector('#field_displayName')

    expect(help.textContent).toContain('Useful integration display names are short, simple and descriptive.')
    expect(input.getAttribute('aria-describedby')).toBe('field_displayName_help')
    expect(help.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})
