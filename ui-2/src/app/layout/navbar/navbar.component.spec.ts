import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing'
import { ReactiveFormsModule } from '@angular/forms'
import { By } from '@angular/platform-browser'
import { BehaviorSubject, of } from 'rxjs'
import { AccountService, LoginService } from 'src/app/account'
import { MemberService } from 'src/app/member/service/member.service'
import { HasAnyAuthorityDirective } from 'src/app/shared/directive/has-any-authority.directive'
import { NgbModal } from '@ng-bootstrap/ng-bootstrap'
import { ApiCredentialsMfaEnabledDialogComponent } from './api-credentials-mfa-enabled-dialog/api-credentials-mfa-enabled-dialog.component'
import { NavbarComponent } from './navbar.component'
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http'
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core'
import { provideHttpClientTesting } from '@angular/common/http/testing'
import { OidcSecurityService } from 'angular-auth-oidc-client'
import { FeatureToggleService } from 'src/app/shared/service/feature-toggle.service'
import { Router, RouterModule } from '@angular/router'
import { AlertMessage, AlertType } from 'src/app/app.constants'
import { AlertService } from 'src/app/shared/service/alert.service'

describe('NavbarComponent', () => {
  let component: NavbarComponent
  let fixture: ComponentFixture<NavbarComponent>
  let loginService: jasmine.SpyObj<LoginService>
  let accountService: jasmine.SpyObj<AccountService>
  let memberService: jasmine.SpyObj<MemberService>
  let modalService: jasmine.SpyObj<NgbModal>
  let featureToggleService: jasmine.SpyObj<FeatureToggleService>
  let alertService: jasmine.SpyObj<AlertService>
  let router: Router

  beforeEach(() => {
    spyOn(console, 'warn').and.stub()

    const featureToggleSpy = jasmine.createSpyObj('FeatureToggleService', ['isEnabled', 'initFeatures'])
    featureToggleSpy.initFeatures.and.returnValue(of(null))
    const loginServiceSpy = jasmine.createSpyObj('LoginService', ['login', 'logout'])
    const memberServiceSpy = jasmine.createSpyObj('MemberService', ['find', 'setManagedMember'])
    const accountServiceSpy = jasmine.createSpyObj('AccountService', [
      'getAccountData',
      'isAuthenticated',
      'hasAnyAuthority',
      'isLoggedAs',
      'isOrganizationOwner',
      'isManageApiCredentialsEnabled',
      'isMFAEnabled',
      'getImageUrl',
      'getMemberId',
    ])
    accountServiceSpy.getAccountData.and.returnValue(of(null))
    ;(accountServiceSpy as any).accountData = new BehaviorSubject(null)
    const modalServiceSpy = jasmine.createSpyObj('NgbModal', ['open'])
    const alertServiceSpy = jasmine.createSpyObj('AlertService', ['broadcast'])
    const mockOidcSecurityService = {
      checkAuth: () => of({ isAuthenticated: true, userData: { email: 'test@email.com' } }),
      userData$: of({ email: 'test@email.com' }),
      isAuthenticated$: of({ isAuthenticated: true }),
      logoff: jasmine.createSpy('logoff'),
    }

    TestBed.configureTestingModule({
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
      imports: [
        ReactiveFormsModule,
        RouterModule.forRoot([{ path: 'api-credentials/:memberId', children: [] }]),
        NavbarComponent,
        HasAnyAuthorityDirective,
      ],
      providers: [
        { provide: LoginService, useValue: loginServiceSpy },
        { provide: MemberService, useValue: memberServiceSpy },
        { provide: AccountService, useValue: accountServiceSpy },
        { provide: NgbModal, useValue: modalServiceSpy },
        { provide: AlertService, useValue: alertServiceSpy },
        { provide: OidcSecurityService, useValue: mockOidcSecurityService },
        { provide: FeatureToggleService, useValue: featureToggleSpy },
        provideHttpClient(withInterceptorsFromDi()),
        provideHttpClientTesting(),
      ],
    }).compileComponents()

    loginService = TestBed.inject(LoginService) as jasmine.SpyObj<LoginService>
    memberService = TestBed.inject(MemberService) as jasmine.SpyObj<MemberService>
    accountService = TestBed.inject(AccountService) as jasmine.SpyObj<AccountService>
    modalService = TestBed.inject(NgbModal) as jasmine.SpyObj<NgbModal>
    featureToggleService = TestBed.inject(FeatureToggleService) as jasmine.SpyObj<FeatureToggleService>
    alertService = TestBed.inject(AlertService) as jasmine.SpyObj<AlertService>
    router = TestBed.inject(Router)
    spyOn(router, 'navigate').and.returnValue(Promise.resolve(true))
  })

  function createComponent() {
    fixture = TestBed.createComponent(NavbarComponent)
    component = fixture.componentInstance
  }

  it('should create', () => {
    createComponent()
    expect(component).toBeTruthy()
  })

  it('should display reports menu', fakeAsync(() => {
    featureToggleService.isEnabled.withArgs('MANAGE_API_CREDENTIALS').and.returnValue(false)

    accountService.isAuthenticated.and.returnValue(true)
    accountService.hasAnyAuthority.and.returnValue(false)
    accountService.hasAnyAuthority.withArgs(['ROLE_USER']).and.returnValue(true)
    accountService.isOrganizationOwner.and.returnValue(false)
    accountService.isManageApiCredentialsEnabled.and.returnValue(false)
    accountService.getImageUrl.and.returnValue(null)
    accountService.getMemberId.and.returnValue('memberId')
    accountService.getAccountData.and.returnValue(
      of({
        id: 'id',
        activated: true,
        authorities: ['ROLE_USER'],
        email: 'email@email.com',
        firstName: 'name',
        langKey: 'en',
        lastName: 'surname',
        imageUrl: 'url',
        salesforceId: 'sfid',
        loggedAs: false,
        loginAs: 'sfid',
        mainContact: false,
        mfaEnabled: false,
        memberId: 'memberId',
        manageApiCredsEnabled: false,
      })
    )
    memberService.find.and.returnValue(of({ id: 'id', client_id: 'a', isConsortiumLead: false }))

    createComponent()
    fixture.detectChanges()
    tick()

    const debugElement = fixture.debugElement.query(By.css('#tools-menu'))
    expect(debugElement).toBeTruthy()

    const consortiaReportLink = fixture.debugElement.query(By.css('#consortiaReportLink'))
    expect(consortiaReportLink).toBeFalsy()

    const consortiumMemberAffiliationsReportLink = fixture.debugElement.query(
      By.css('#consortiumMemberAffiliationsReportLink')
    )
    expect(consortiumMemberAffiliationsReportLink).toBeFalsy()

    const affiliationManagerLink = fixture.debugElement.query(By.css('#affiliationManagerLink'))
    expect(affiliationManagerLink).toBeFalsy()

    const dropdownHeaders = fixture.debugElement.queryAll(By.css('.dropdown-header'))
    const toolsHeader = dropdownHeaders.find((el) => el.nativeElement.textContent.trim() === 'Tools')
    expect(toolsHeader).toBeUndefined()

    const dropdownDivider = fixture.debugElement.query(By.css('.dropdown-divider'))
    expect(dropdownDivider).toBeFalsy()

    const reportsHeader = dropdownHeaders.find((el) => el.nativeElement.textContent.trim() === 'Reports')
    expect(reportsHeader).toBeTruthy()
  }))

  it('should display consortia report link', fakeAsync(() => {
    accountService.isAuthenticated.and.returnValue(true)
    accountService.hasAnyAuthority.and.returnValue(false)
    accountService.hasAnyAuthority.withArgs(['ROLE_CONSORTIUM_LEAD']).and.returnValue(true)
    accountService.hasAnyAuthority.withArgs(['ROLE_USER']).and.returnValue(true)
    accountService.isOrganizationOwner.and.returnValue(false)
    accountService.getImageUrl.and.returnValue(null)
    accountService.getMemberId.and.returnValue('memberId')
    accountService.getAccountData.and.returnValue(
      of({
        id: 'id',
        activated: true,
        authorities: ['ROLE_USER', 'ROLE_CONSORTIUM_LEAD'],
        email: 'email@email.com',
        firstName: 'name',
        langKey: 'en',
        lastName: 'surname',
        imageUrl: 'url',
        salesforceId: 'sfid',
        loggedAs: false,
        loginAs: 'sfid',
        mainContact: false,
        mfaEnabled: false,
        memberId: 'memberId',
        manageApiCredsEnabled: false,
      })
    )
    memberService.find.and.returnValue(of({ id: 'id', client_id: 'a', isConsortiumLead: true }))
    createComponent()
    fixture.detectChanges()
    tick()

    const consortiaReportLink = fixture.debugElement.query(By.css('#consortiaReportLink'))
    expect(consortiaReportLink).toBeTruthy()

    const consortiumMemberAffiliationsReportLink = fixture.debugElement.query(
      By.css('#consortiumMemberAffiliationsReportLink')
    )
    expect(consortiumMemberAffiliationsReportLink).toBeTruthy()
  }))

  it('should display the affiliation manager link', fakeAsync(() => {
    accountService.isAuthenticated.and.returnValue(true)
    accountService.hasAnyAuthority.and.returnValue(false)
    accountService.hasAnyAuthority.withArgs(['ASSERTION_SERVICE_ENABLED']).and.returnValue(true)
    accountService.hasAnyAuthority.withArgs(['ROLE_USER']).and.returnValue(true)
    accountService.isOrganizationOwner.and.returnValue(false)
    accountService.getImageUrl.and.returnValue(null)
    accountService.getMemberId.and.returnValue('memberId')
    accountService.getAccountData.and.returnValue(
      of({
        id: 'id',
        activated: true,
        authorities: ['ROLE_USER', 'ASSERTION_SERVICE_ENABLED'],
        email: 'email@email.com',
        firstName: 'name',
        langKey: 'en',
        lastName: 'surname',
        imageUrl: 'url',
        salesforceId: 'sfid',
        loggedAs: false,
        loginAs: 'sfid',
        mainContact: false,
        mfaEnabled: false,
        memberId: 'memberId',
        manageApiCredsEnabled: false,
      })
    )
    memberService.find.and.returnValue(of({ id: 'id', client_id: 'a', isConsortiumLead: true }))
    createComponent()
    fixture.detectChanges()
    tick()

    const affiliationManagerLink = fixture.debugElement.query(By.css('#affiliationManagerLink'))
    expect(affiliationManagerLink).toBeTruthy()
  }))

  it('should display the manage API credentials link', fakeAsync(() => {
    featureToggleService.isEnabled.withArgs('MANAGE_API_CREDENTIALS').and.returnValue(true)

    accountService.isAuthenticated.and.returnValue(true)
    accountService.hasAnyAuthority.and.returnValue(false)
    accountService.hasAnyAuthority.withArgs(['ROLE_USER']).and.returnValue(true)
    accountService.isOrganizationOwner.and.returnValue(false)
    accountService.isManageApiCredentialsEnabled.and.returnValue(true)
    accountService.getImageUrl.and.returnValue(null)
    accountService.getAccountData.and.returnValue(
      of({
        id: 'id',
        activated: true,
        authorities: ['ROLE_USER'],
        email: 'email@email.com',
        firstName: 'name',
        langKey: 'en',
        lastName: 'surname',
        imageUrl: 'url',
        salesforceId: 'sfid',
        memberId: 'memberId',
        loggedAs: false,
        loginAs: 'sfid',
        mainContact: false,
        mfaEnabled: false,
        manageApiCredsEnabled: true,
      })
    )
    accountService.getMemberId.and.returnValue('memberId')
    memberService.find.and.returnValue(
      of({ id: 'id', client_id: 'a', isConsortiumLead: false, superadminEnabled: false })
    )
    createComponent()
    fixture.detectChanges()
    tick()

    const manageApiCredentialsLink = fixture.debugElement.query(By.css('#manageApiCredentialsLink'))
    expect(manageApiCredentialsLink).toBeTruthy()
  }))

  it('should hide the manage API credentials link when the membership type is NONE', fakeAsync(() => {
    featureToggleService.isEnabled.withArgs('MANAGE_API_CREDENTIALS').and.returnValue(true)

    accountService.isAuthenticated.and.returnValue(true)
    accountService.hasAnyAuthority.and.returnValue(false)
    accountService.hasAnyAuthority.withArgs(['ROLE_USER']).and.returnValue(true)
    accountService.isOrganizationOwner.and.returnValue(false)
    accountService.isManageApiCredentialsEnabled.and.returnValue(true)
    accountService.getImageUrl.and.returnValue(null)
    accountService.getMemberId.and.returnValue('memberId')
    accountService.getAccountData.and.returnValue(
      of({
        id: 'id',
        activated: true,
        authorities: ['ROLE_USER'],
        email: 'email@email.com',
        firstName: 'name',
        langKey: 'en',
        lastName: 'surname',
        imageUrl: 'url',
        salesforceId: 'sfid',
        memberId: 'memberId',
        loggedAs: false,
        loginAs: 'sfid',
        mainContact: false,
        mfaEnabled: false,
        manageApiCredsEnabled: true,
      })
    )
    memberService.find.and.returnValue(
      of({ id: 'id', client_id: 'a', isConsortiumLead: false, superadminEnabled: false, apiAccessLevel: 'none' })
    )
    createComponent()
    fixture.detectChanges()
    tick()

    expect(fixture.debugElement.query(By.css('#manageApiCredentialsLink'))).toBeNull()
  }))

  it('should open MFA dialog when manage API credentials is clicked and MFA is not enabled', fakeAsync(() => {
    featureToggleService.isEnabled.withArgs('MANAGE_API_CREDENTIALS').and.returnValue(true)

    accountService.isAuthenticated.and.returnValue(true)
    accountService.hasAnyAuthority.and.returnValue(false)
    accountService.hasAnyAuthority.withArgs(['ROLE_USER']).and.returnValue(true)
    accountService.isOrganizationOwner.and.returnValue(false)
    accountService.isManageApiCredentialsEnabled.and.returnValue(true)
    accountService.isMFAEnabled.and.returnValue(false)
    accountService.getImageUrl.and.returnValue(null)
    accountService.getMemberId.and.returnValue('123')
    accountService.getAccountData.and.returnValue(
      of({
        id: 'id',
        activated: true,
        authorities: ['ROLE_USER'],
        email: 'email@email.com',
        firstName: 'name',
        langKey: 'en',
        lastName: 'surname',
        imageUrl: 'url',
        salesforceId: 'sfid',
        memberId: '1234',
        loggedAs: false,
        loginAs: '1234',
        mainContact: false,
        mfaEnabled: false,
        manageApiCredsEnabled: true,
      })
    )
    memberService.find.and.returnValue(of({ id: 'id', client_id: 'a', isConsortiumLead: false }))
    createComponent()
    fixture.detectChanges()
    tick()

    const manageApiCredentialsLink = fixture.debugElement.query(By.css('#manageApiCredentialsLink'))
    manageApiCredentialsLink.nativeElement.click()

    expect(modalService.open).toHaveBeenCalledWith(ApiCredentialsMfaEnabledDialogComponent, {
      backdrop: 'static',
      centered: true,
    })
  }))

  it('should navigate to the member-scoped API credentials page when MFA is enabled', () => {
    accountService.isMFAEnabled.and.returnValue(true)
    accountService.getMemberId.and.returnValue('memberId')

    component = TestBed.createComponent(NavbarComponent).componentInstance
    component.manageApiCredentials()

    expect(router.navigate).toHaveBeenCalledWith(['/api-credentials', 'memberId'])
    expect(modalService.open).not.toHaveBeenCalled()
  })

  it('should show an error instead of navigating when MFA is enabled without a member id', () => {
    accountService.isMFAEnabled.and.returnValue(true)
    accountService.getMemberId.and.returnValue(null)

    component = TestBed.createComponent(NavbarComponent).componentInstance
    component.manageApiCredentials()

    expect(router.navigate).not.toHaveBeenCalled()
    expect(alertService.broadcast).toHaveBeenCalledWith(AlertType.TOAST, AlertMessage.API_CREDENTIAL_SEARCH_ERROR)
  })

  it('should link to the info-site Affiliation Manager credentials form while the in-portal form is off', fakeAsync(() => {
    featureToggleService.isEnabled.withArgs('MANAGE_API_CREDENTIALS').and.returnValue(false)

    accountService.isAuthenticated.and.returnValue(true)
    accountService.hasAnyAuthority.and.returnValue(false)
    accountService.hasAnyAuthority.withArgs(['ROLE_USER']).and.returnValue(true)
    accountService.isOrganizationOwner.and.returnValue(false)
    accountService.isManageApiCredentialsEnabled.and.returnValue(false)
    accountService.getImageUrl.and.returnValue(null)
    accountService.getMemberId.and.returnValue('memberId')
    accountService.getAccountData.and.returnValue(
      of({
        id: 'id',
        activated: true,
        authorities: ['ROLE_USER'],
        email: 'email@email.com',
        firstName: 'name',
        langKey: 'en',
        lastName: 'surname',
        imageUrl: 'url',
        salesforceId: 'sfid',
        loggedAs: false,
        loginAs: 'sfid',
        mainContact: false,
        mfaEnabled: false,
        memberId: 'memberId',
        manageApiCredsEnabled: false,
      })
    )
    memberService.find.and.returnValue(of({ id: 'id', client_id: 'a', isConsortiumLead: false }))

    createComponent()
    fixture.detectChanges()
    tick()

    expect(fixture.debugElement.query(By.css('#applyForAffiliationManagerCredsLink'))).toBeTruthy()
  }))

  it('should hide the info-site Affiliation Manager credentials link once the in-portal form is on', fakeAsync(() => {
    featureToggleService.isEnabled.withArgs('MANAGE_API_CREDENTIALS').and.returnValue(true)

    accountService.isAuthenticated.and.returnValue(true)
    accountService.hasAnyAuthority.and.returnValue(false)
    accountService.hasAnyAuthority.withArgs(['ROLE_USER']).and.returnValue(true)
    accountService.isOrganizationOwner.and.returnValue(false)
    accountService.isManageApiCredentialsEnabled.and.returnValue(false)
    accountService.getImageUrl.and.returnValue(null)
    accountService.getMemberId.and.returnValue('memberId')
    accountService.getAccountData.and.returnValue(
      of({
        id: 'id',
        activated: true,
        authorities: ['ROLE_USER'],
        email: 'email@email.com',
        firstName: 'name',
        langKey: 'en',
        lastName: 'surname',
        imageUrl: 'url',
        salesforceId: 'sfid',
        loggedAs: false,
        loginAs: 'sfid',
        mainContact: false,
        mfaEnabled: false,
        memberId: 'memberId',
        manageApiCredsEnabled: false,
      })
    )
    memberService.find.and.returnValue(of({ id: 'id', client_id: 'a', isConsortiumLead: false }))

    createComponent()
    fixture.detectChanges()
    tick()

    expect(fixture.debugElement.query(By.css('#applyForAffiliationManagerCredsLink'))).toBeNull()
  }))
})
