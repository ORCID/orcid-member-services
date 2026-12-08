import { ComponentFixture, TestBed } from '@angular/core/testing'
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core'
import { ActivatedRoute, convertToParamMap, Router, RouterModule } from '@angular/router'
import { BehaviorSubject, of, throwError } from 'rxjs'
import { AccountService } from '../account'
import { AlertMessage, AlertType } from '../app.constants'
import { IMember } from '../member/model/member.model'
import { MemberService } from '../member/service/member.service'
import { AlertService } from '../shared/service/alert.service'
import { AffiliationManagerCredentialsApplyComponent } from './affiliation-manager-credentials-apply.component'
import { ApiCredentialsService } from './service/api-credentials.service'

describe('AffiliationManagerCredentialsApplyComponent', () => {
  let component: AffiliationManagerCredentialsApplyComponent
  let fixture: ComponentFixture<AffiliationManagerCredentialsApplyComponent>
  let router: Router
  let alertService: jasmine.SpyObj<AlertService>
  let apiCredentialsService: jasmine.SpyObj<ApiCredentialsService>
  let memberService: jasmine.SpyObj<MemberService>

  const member: IMember = {
    salesforceId: 'memberId',
    parentSalesforceId: 'leadId',
    isConsortiumLead: false,
    clientName: 'Member Org',
  }
  const consortiumLead: IMember = { salesforceId: 'leadId', isConsortiumLead: true, clientName: 'Lead Org' }

  const createComponent = () => {
    fixture = TestBed.createComponent(AffiliationManagerCredentialsApplyComponent)
    component = fixture.componentInstance
    fixture.detectChanges()
  }

  const valueOf = (selector: string): string => fixture.nativeElement.querySelector(selector).value

  beforeEach(() => {
    const alertServiceSpy = jasmine.createSpyObj('AlertService', ['broadcast'])
    const apiCredentialsServiceSpy = jasmine.createSpyObj('ApiCredentialsService', [
      'submitAffiliationManagerCredentialsApplication',
    ])
    apiCredentialsServiceSpy.submitAffiliationManagerCredentialsApplication.and.returnValue(of(void 0))
    const memberServiceSpy = jasmine.createSpyObj('MemberService', ['find', 'getMemberData'])
    memberServiceSpy.find.withArgs('memberId').and.returnValue(of(member))
    memberServiceSpy.find.withArgs('leadId').and.returnValue(of(consortiumLead))
    memberServiceSpy.getMemberData.and.returnValue(of({ website: 'https://member.example.org' }))

    TestBed.configureTestingModule({
      imports: [RouterModule.forRoot([]), AffiliationManagerCredentialsApplyComponent],
      providers: [
        { provide: AlertService, useValue: alertServiceSpy },
        { provide: ApiCredentialsService, useValue: apiCredentialsServiceSpy },
        { provide: MemberService, useValue: memberServiceSpy },
        { provide: AccountService, useValue: { accountData: new BehaviorSubject({ email: 'requester@example.org' }) } },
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
    memberService = TestBed.inject(MemberService) as jasmine.SpyObj<MemberService>
  })

  it('should create', () => {
    createComponent()

    expect(component).toBeTruthy()
  })

  it('should prefill the collated organisation, homepage and requester details', () => {
    createComponent()

    expect(memberService.getMemberData).toHaveBeenCalledWith('memberId')
    expect(valueOf('#field_organizationName')).toBe('Member Org')
    expect(valueOf('#field_consortiumLeadName')).toBe('Lead Org')
    expect(valueOf('#field_requesterEmail')).toBe('requester@example.org')
    expect(valueOf('#field_institutionHomepageUrl')).toBe('https://member.example.org')
  })

  it('should leave the homepage empty when the member data cannot be loaded', () => {
    memberService.getMemberData.and.returnValue(of(null))
    createComponent()

    expect(valueOf('#field_institutionHomepageUrl')).toBe('')
  })

  const isReadOnly = (selector: string): boolean => fixture.nativeElement.querySelector(selector).readOnly

  it('should keep prefilled fields read-only', () => {
    createComponent()

    expect(isReadOnly('#field_organizationName')).toBeTrue()
    expect(isReadOnly('#field_consortiumLeadName')).toBeTrue()
    expect(isReadOnly('#field_institutionHomepageUrl')).toBeTrue()
    expect(isReadOnly('#field_requesterEmail')).toBeTrue()
  })

  it('should show the consortium details as locked read-only fields', () => {
    createComponent()

    expect(isReadOnly('#field_consortiumMember')).toBeTrue()
    expect(valueOf('#field_consortiumMember')).toBe('Yes')
    const lockedGroups = fixture.nativeElement.querySelectorAll('.locked-field')
    expect(lockedGroups.length).toBe(2)
    expect(fixture.nativeElement.querySelector('label[for="field_consortiumLeadName"] .required-marker')).toBeNull()
  })

  it('should link the notes helper text to the textarea for screen readers', () => {
    createComponent()

    const textarea = fixture.nativeElement.querySelector('#field_notes')
    expect(fixture.nativeElement.querySelector(`#${textarea.getAttribute('aria-describedby')}`).textContent).toContain(
      'Add any additional information'
    )
  })

  it('should unlock the consortium lead name and mark it required when the lookup fails', () => {
    memberService.find.withArgs('memberId').and.returnValue(throwError(() => new Error('failed')))
    createComponent()
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelectorAll('.locked-field').length).toBe(1)
    expect(fixture.nativeElement.querySelector('label[for="field_consortiumLeadName"] .required-marker')).not.toBeNull()
  })

  it('should let the member fill in the homepage when none is on file', () => {
    memberService.getMemberData.and.returnValue(of(null))
    createComponent()
    fixture.detectChanges()

    expect(isReadOnly('#field_institutionHomepageUrl')).toBeFalse()
    expect(isReadOnly('#field_organizationName')).toBeTrue()
  })

  it('should not make the homepage editable while member data is still loading', () => {
    memberService.getMemberData.and.returnValue(new BehaviorSubject<undefined>(undefined))
    createComponent()
    fixture.detectChanges()

    expect(isReadOnly('#field_institutionHomepageUrl')).toBeTrue()
  })

  it('should let the member fill in empty organisation and consortium lead names', () => {
    memberService.find.withArgs('memberId').and.returnValue(of({ ...member, clientName: undefined }))
    memberService.find.withArgs('leadId').and.returnValue(of({ ...consortiumLead, clientName: undefined }))
    createComponent()
    fixture.detectChanges()

    expect(isReadOnly('#field_organizationName')).toBeFalse()
    expect(isReadOnly('#field_consortiumLeadName')).toBeFalse()
  })

  it('should let the member fill in the names when the lookup fails', () => {
    memberService.find.withArgs('memberId').and.returnValue(throwError(() => new Error('failed')))
    createComponent()
    fixture.detectChanges()

    expect(isReadOnly('#field_organizationName')).toBeFalse()
    expect(isReadOnly('#field_consortiumLeadName')).toBeFalse()
  })

  it('should let the member correct a prefilled homepage that is not a valid URL', () => {
    memberService.getMemberData.and.returnValue(of({ website: 'www.member.example.org' }))
    createComponent()
    fixture.detectChanges()

    expect(isReadOnly('#field_institutionHomepageUrl')).toBeFalse()
    expect(component.applyForm.controls.institutionHomepageUrl.hasError('invalidUrl')).toBeTrue()
  })

  it('should show an invalid URL message and block submission for a bad homepage', () => {
    memberService.getMemberData.and.returnValue(of(null))
    createComponent()
    component.applyForm.controls.institutionHomepageUrl.setValue('example.org')

    component.save()
    fixture.detectChanges()

    expect(apiCredentialsService.submitAffiliationManagerCredentialsApplication).not.toHaveBeenCalled()
    expect(fixture.nativeElement.querySelector('#field_institutionHomepageUrl + small').textContent).toContain(
      'valid URL starting with http'
    )
  })

  it('should submit the values the member filled in for empty fields', () => {
    memberService.getMemberData.and.returnValue(of(null))
    createComponent()
    fixture.detectChanges()

    component.applyForm.controls.institutionHomepageUrl.setValue('  https://typed.example.org ')
    component.applyForm.controls.institutionHomepageUrl.markAsDirty()
    component.save()

    expect(apiCredentialsService.submitAffiliationManagerCredentialsApplication).toHaveBeenCalledWith({
      orgName: 'Member Org',
      consortiumLeadName: 'Lead Org',
      orgHomePage: 'https://typed.example.org',
    })
  })

  it('should not overwrite what the member typed when the lookup finishes later', () => {
    const memberData = new BehaviorSubject<{ website?: string } | null | undefined>(undefined)
    memberService.getMemberData.and.returnValue(memberData)
    createComponent()
    memberData.next(null)

    component.applyForm.controls.institutionHomepageUrl.setValue('https://typed.example.org')
    component.applyForm.controls.institutionHomepageUrl.markAsDirty()
    memberData.next({ website: 'https://late.example.org' })

    expect(component.applyForm.controls.institutionHomepageUrl.value).toBe('https://typed.example.org')
  })

  it('should mark the pre-filled fields as required so a failed lookup cannot be submitted silently', () => {
    createComponent()

    expect(component.applyForm.controls.organizationName.hasError('required')).toBeFalse()
    expect(component.applyForm.controls.consortiumLeadName.hasError('required')).toBeFalse()
    expect(component.applyForm.controls.requesterEmail.hasError('required')).toBeFalse()
    expect(component.applyForm.controls.institutionHomepageUrl.hasError('required')).toBeFalse()
    expect(component.applyForm.valid).toBeTrue()
  })

  it('should not submit and should show a required-field error when a value fails to load', () => {
    memberService.getMemberData.and.returnValue(of(null))
    createComponent()

    component.save()
    fixture.detectChanges()

    expect(apiCredentialsService.submitAffiliationManagerCredentialsApplication).not.toHaveBeenCalled()
    expect(component.applyForm.controls.institutionHomepageUrl.touched).toBeTrue()
    expect(fixture.nativeElement.querySelector('#field_institutionHomepageUrl + small')).not.toBeNull()
  })

  it('should send non-consortium members back to the credentials list', () => {
    memberService.find.withArgs('memberId').and.returnValue(of({ salesforceId: 'memberId', isConsortiumLead: false }))
    createComponent()

    expect(router.navigate).toHaveBeenCalledWith(['/api-credentials', 'memberId'])
    expect(memberService.find).not.toHaveBeenCalledWith('leadId')
  })

  it('should let a consortium lead that is a member of its own consortium apply, with itself as the lead', () => {
    memberService.find
      .withArgs('memberId')
      .and.returnValue(
        of({
          salesforceId: 'memberId',
          parentSalesforceId: 'memberId',
          isConsortiumLead: true,
          clientName: 'Mambo No 5',
        })
      )
    createComponent()

    expect(router.navigate).not.toHaveBeenCalled()
    expect(valueOf('#field_organizationName')).toBe('Mambo No 5')
    expect(valueOf('#field_consortiumLeadName')).toBe('Mambo No 5')
  })

  it('should send a consortium lead outside its own consortium back to the credentials list', () => {
    memberService.find.withArgs('memberId').and.returnValue(of({ salesforceId: 'memberId', isConsortiumLead: true }))
    createComponent()

    expect(router.navigate).toHaveBeenCalledWith(['/api-credentials', 'memberId'])
  })

  it('should show an error when the organisation details cannot be loaded', () => {
    memberService.find.withArgs('memberId').and.returnValue(throwError(() => new Error('failed')))
    createComponent()

    expect(alertService.broadcast).toHaveBeenCalledWith(AlertType.TOAST, AlertMessage.API_CREDENTIAL_MEMBER_LOAD_ERROR)
  })

  it('should submit the trimmed notes, then broadcast a toast and navigate to the list', () => {
    createComponent()
    component.applyForm.controls.notes.setValue('  Please call us  ')

    component.save()

    expect(apiCredentialsService.submitAffiliationManagerCredentialsApplication).toHaveBeenCalledWith({
      orgName: 'Member Org',
      consortiumLeadName: 'Lead Org',
      orgHomePage: 'https://member.example.org',
      notes: 'Please call us',
    })
    expect(alertService.broadcast).toHaveBeenCalledWith(AlertType.TOAST, AlertMessage.API_CREDENTIAL_APPLICATION_SUBMITTED)
    expect(router.navigate).toHaveBeenCalledWith(['/api-credentials', 'memberId'])
  })

  it('should submit the organisation details without notes when notes are blank', () => {
    createComponent()
    component.applyForm.controls.notes.setValue('   ')

    component.save()

    expect(apiCredentialsService.submitAffiliationManagerCredentialsApplication).toHaveBeenCalledWith({
      orgName: 'Member Org',
      consortiumLeadName: 'Lead Org',
      orgHomePage: 'https://member.example.org',
    })
  })

  it('should stay on the form and show an error when submission fails', () => {
    apiCredentialsService.submitAffiliationManagerCredentialsApplication.and.returnValue(
      throwError(() => new Error('The service is unavailable'))
    )
    createComponent()

    component.save()

    expect(alertService.broadcast).toHaveBeenCalledWith(AlertType.TOAST, AlertMessage.API_CREDENTIAL_APPLICATION_ERROR)
    expect(router.navigate).not.toHaveBeenCalled()
  })
})
