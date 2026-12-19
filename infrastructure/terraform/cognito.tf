# Rolling Local on the shared Ahara Cognito pool (ahara/INTEGRATION.md, Step 6).
#
# Operators sign up and sign in on the pool's managed login pages from the site, the iOS app and
# the Android app, through one public PKCE client. The ahara-auth app registry entry
# `rolling-local` registers the API's origin as a resource server, so tokens requested with
# `resource = auth_resource` carry it as aud. The operator ALB rule requires that aud,
# `rolling-local` in ahara_apps, and an access token.

# Shared Ahara public PKCE web client (published by ahara-auth).
data "aws_ssm_parameter" "web_client_id" {
  name = "/ahara-auth/web-client-id"
}

locals {
  site_origin     = "https://${local.site}"
  auth_resource   = "https://${local.api}"
  cognito_app_key = "rolling-local"
  login_origin    = "https://${module.ctx.cognito.domain}"
  operator_routes = ["${local.site_origin}/register", "${local.site_origin}/admin"]
  web_client_id   = nonsensitive(data.aws_ssm_parameter.web_client_id.value)

  auth_claims = [
    { name = "aud", format = "single-string", values = [local.auth_resource] },
    { name = "ahara_apps", format = "string-array", values = [local.cognito_app_key] },
    { name = "token_use", format = "single-string", values = ["access"] },
  ]
}

# The owner administers registrations at /admin. ahara-infra publishes the owner's subject.
data "aws_ssm_parameter" "owner_subject" {
  name = "/ahara/cognito/owner-subject"
}
