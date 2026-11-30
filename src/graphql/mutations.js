/* eslint-disable */
// this is an auto generated file. This will be overwritten

export const ActiveOrDeactiveBMSUser = /* GraphQL */ `
  mutation ActiveOrDeactiveBMSUser($input: ActiveOrDeactiveBMSUserInput) {
    ActiveOrDeactiveBMSUser(input: $input)
  }
`;
export const CreateBMSUser = /* GraphQL */ `
  mutation CreateBMSUser($input: CreateBMSUserInput) {
    CreateBMSUser(input: $input)
  }
`;
export const UpdateBMSUser = /* GraphQL */ `
  mutation UpdateBMSUser($input: updateBMSUserInput) {
    UpdateBMSUser(input: $input)
  }
`;
export const CreateOrganization = /* GraphQL */ `
  mutation CreateOrganization($input: CreateOrganizationInput) {
    CreateOrganization(input: $input)
  }
`;
export const UpdateOrganizationDetails = /* GraphQL */ `
  mutation UpdateOrganizationDetails($input: UpdateOrganizationInput) {
    UpdateOrganizationDetails(input: $input)
  }
`;
export const DeactiveOrActivateOrganization = /* GraphQL */ `
  mutation DeactiveOrActivateOrganization(
    $input: DeactiveOrActivateOrganizationInput
  ) {
    DeactiveOrActivateOrganization(input: $input)
  }
`;
export const CreateSpecialization = /* GraphQL */ `
  mutation CreateSpecialization($input: CreateSpecializationInput) {
    CreateSpecialization(input: $input)
  }
`;
export const UpdateSpecialization = /* GraphQL */ `
  mutation UpdateSpecialization($input: UpdateSpecializationInput) {
    UpdateSpecialization(input: $input)
  }
`;
export const CreatePOV = /* GraphQL */ `
  mutation CreatePOV($input: CreatePOVInput) {
    CreatePOV(input: $input)
  }
`;
export const UpdatePOV = /* GraphQL */ `
  mutation UpdatePOV($input: UpdatePOVInput) {
    UpdatePOV(input: $input)
  }
`;
export const CreateDevice = /* GraphQL */ `
  mutation CreateDevice($input: CreateDeviceInput) {
    CreateDevice(input: $input)
  }
`;
export const UpdateDevice = /* GraphQL */ `
  mutation UpdateDevice($input: UpdateDeviceInput) {
    UpdateDevice(input: $input)
  }
`;
export const AllowModuleAccessToOrganization = /* GraphQL */ `
  mutation AllowModuleAccessToOrganization(
    $input: AllowModuleAccessToOrganizationInput
  ) {
    AllowModuleAccessToOrganization(input: $input)
  }
`;
export const UploadTutorialFiles = /* GraphQL */ `
  mutation UploadTutorialFiles($input: UploadTutorialFilesInput) {
    UploadTutorialFiles(input: $input)
  }
`;
export const DeleteTutorialFile = /* GraphQL */ `
  mutation DeleteTutorialFile($input: DeleteTutorialFileInput) {
    DeleteTutorialFile(input: $input)
  }
`;
export const CreateNotificationsSettings = /* GraphQL */ `
  mutation CreateNotificationsSettings(
    $input: CreateNotificationsSettingsInput
  ) {
    CreateNotificationsSettings(input: $input)
  }
`;
export const UpdateNotificationSettings = /* GraphQL */ `
  mutation UpdateNotificationSettings($input: UpdateNotificationSettingsInput) {
    UpdateNotificationSettings(input: $input)
  }
`;
export const SendNotificationsToUsers = /* GraphQL */ `
  mutation SendNotificationsToUsers($input: SendNotificationsToUsersInput) {
    SendNotificationsToUsers(input: $input)
  }
`;
export const SupportCases = /* GraphQL */ `
  mutation SupportCases($command: String!, $payload: AWSJSON) {
    SupportCases(command: $command, payload: $payload)
  }
`;
export const SetUserOtp = /* GraphQL */ `
  mutation SetUserOtp($input: SetUserOtpInput!) {
    SetUserOtp(input: $input)
  }
`;
export const RevealUserOtp = /* GraphQL */ `
  mutation RevealUserOtp($input: RevealUserOtpInput!) {
    RevealUserOtp(input: $input)
  }
`;
// PW-100033: the user's full mobile number, BMS_ADMIN only, audit-logged and mailed like RevealUserOtp.
export const RevealUserOtpPhone = /* GraphQL */ `
  mutation RevealUserOtpPhone($input: RevealUserOtpInput!) {
    RevealUserOtpPhone(input: $input)
  }
`;
export const RemoveUserOtp = /* GraphQL */ `
  mutation RemoveUserOtp($input: RemoveUserOtpInput!) {
    RemoveUserOtp(input: $input)
  }
`;
// Org user sign-in status and "Resend invite" (BMS_ADMIN only; RESEND is audit-logged by the backend).
// input { organization_id, target_user_id, action: "STATUS" | "RESEND" }
export const ResendOrgUserInvite = /* GraphQL */ `
  mutation ResendOrgUserInvite($input: ResendOrgUserInviteInput!) {
    ResendOrgUserInvite(input: $input)
  }
`;
