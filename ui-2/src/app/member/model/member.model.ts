import { Moment } from 'moment'

export const MembershipType = {
  BASIC: 'basic',
  PREMIUM: 'premium',
  NONE: 'none',
} as const
export type MembershipType = (typeof MembershipType)[keyof typeof MembershipType]

export interface IMember {
  id?: string
  clientId?: string
  clientName?: string
  clientSecret?: string
  salesforceId?: string
  parentSalesforceId?: string
  isConsortiumLead?: boolean
  superadminEnabled?: boolean
  assertionServiceEnabled?: boolean
  createdBy?: string
  createdDate?: Moment | undefined | null
  lastModifiedBy?: string
  lastModifiedDate?: Moment | undefined | null
  type?: string
  active?: boolean
  apiAccessLevel?: string
  defaultLanguage?: string
}

export class Member implements IMember {
  constructor(
    public id?: string,
    public clientId?: string,
    public clientName?: string,
    public clientSecret?: string,
    public salesforceId?: string,
    public parentSalesforceId?: string,
    public isConsortiumLead?: boolean,
    public superadminEnabled?: boolean,
    public assertionServiceEnabled?: boolean,
    public createdBy?: string,
    public createdDate?: Moment | undefined | null,
    public lastModifiedBy?: string,
    public lastModifiedDate?: Moment | undefined | null,
    public type?: string,
    public active?: boolean,
    public apiAccessLevel?: string,
    public defaultLanguage?: string
  ) {
    this.isConsortiumLead = this.isConsortiumLead || false
    this.superadminEnabled = this.superadminEnabled || false
    this.assertionServiceEnabled = this.assertionServiceEnabled || false
  }
}

// A consortium member belongs to a consortium lead. A lead can be a member of its own consortium, in which
// case its parent is itself; a member that is not a lead and has itself as parent is a direct member.
export function isConsortiumMember(
  member: IMember | null | undefined
): member is IMember & { parentSalesforceId: string } {
  return (
    !!member &&
    !!member.parentSalesforceId &&
    (!!member.isConsortiumLead || member.parentSalesforceId !== member.salesforceId)
  )
}
