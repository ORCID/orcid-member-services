package org.orcid.mp.member.client;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.orcid.mp.member.apicreds.ApiClientDetails;
import org.orcid.mp.member.apicreds.ApiClientSecret;
import org.orcid.mp.member.apicreds.ApiClientSummaryPage;
import org.orcid.mp.member.error.ApiClientValidationException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClientResponseException;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.Supplier;

@Component
public class ApiCredentialsServiceClient {

    private static final Logger LOG = LoggerFactory.getLogger(ApiCredentialsServiceClient.class);

    private final AtomicReference<String> accessToken = new AtomicReference<>();
    private static final ObjectMapper objectMapper = new ObjectMapper();

    @Value("${application.apicreds.apiBaseUrl}")
    private String apiBaseUrl;

    @Value("${application.apicreds.clientId}")
    private String clientId;

    @Value("${application.apicreds.clientSecret}")
    private String clientSecret;

    @Autowired
    @Qualifier("apiCredentialsServiceRestClient")
    private RestClient restClient;

    public ApiClientSummaryPage getApiClientsForMember(String memberId) {
        LOG.debug("Fetching example data from new API...");
        return request(() -> getApiClients(memberId));
    }

    public ApiClientDetails create(ApiClientDetails clientRequest) {
        return request(() -> restClient.post()
                .uri(apiBaseUrl + "/client-details")
                .headers(headers -> headers.setBearerAuth(accessToken.get()))
                .body(clientRequest)
                .retrieve()
                .body(ApiClientDetails.class));
    }

    public ApiClientDetails update(String clientDetailsId, ApiClientDetails clientRequest) {
        try {
            return request(() -> restClient.put()
                    .uri(apiBaseUrl + "/client-details/{id}", clientDetailsId)
                    .headers(headers -> headers.setBearerAuth(accessToken.get()))
                    .body(clientRequest)
                    .retrieve()
                    .body(ApiClientDetails.class));
        } catch (HttpClientErrorException.BadRequest e) {
            throw new ApiClientValidationException(extractErrors(e.getResponseBodyAsString()));
        }
    }

    public boolean resetClientSecret(String clientDetailsId) {
        // upstream reads the raw request body as the client id, so it must not be JSON encoded
        Boolean result = request(() -> restClient.post()
                .uri(apiBaseUrl + "/client-details/resetClientSecret")
                .headers(headers -> headers.setBearerAuth(accessToken.get()))
                .contentType(MediaType.TEXT_PLAIN)
                .body(clientDetailsId)
                .retrieve()
                .body(Boolean.class));
        return Boolean.TRUE.equals(result);
    }

    public String getClientSecret(String clientDetailsId) {
        try {
            ApiClientSecret secret = request(() -> restClient.get()
                    .uri(apiBaseUrl + "/client-details/{id}/secret", clientDetailsId)
                    .accept(MediaType.APPLICATION_JSON)
                    .headers(headers -> headers.setBearerAuth(accessToken.get()))
                    .retrieve()
                    .body(ApiClientSecret.class));
            return secret != null ? secret.getClientSecret() : null;
        } catch (HttpClientErrorException.NotFound e) {
            return null;
        }
    }

    public void enableClientsForMember(String memberId) {
        changeClientsStatus(memberId, apiBaseUrl + "/client-details/{memberId}/enable", memberId);
    }

    public void disableClientsForMember(String memberId, String deactivatedBy) {
        changeClientsStatus(memberId, apiBaseUrl + "/client-details/{memberId}/disable?deactivatedBy={deactivatedBy}", memberId, deactivatedBy);
    }

    private void changeClientsStatus(String memberId, String uriTemplate, Object... uriVariables) {
        try {
            request(() -> restClient.post()
                    .uri(uriTemplate, uriVariables)
                    .headers(headers -> headers.setBearerAuth(accessToken.get()))
                    .retrieve()
                    .toBodilessEntity());
        } catch (HttpClientErrorException.NotFound e) {
            // upstream answers 404 when the member has no clients
            LOG.debug("No api clients found for member {}", memberId);
        }
    }

    private List<String> extractErrors(String body) {
        List<String> errors = new ArrayList<>();
        try {
            JsonNode root = objectMapper.readTree(body);
            root.path("errors").forEach(n -> errors.add(n.asText()));
            root.path("redirectUris").forEach(uri -> uri.path("errors").forEach(n -> errors.add(n.asText())));
        } catch (Exception ignored) {
            // body was empty or not JSON, the generic message below is used
        }
        if (errors.isEmpty()) {
            errors.add("Unable to save this client. Please check the values and try again.");
        }
        return errors;
    }

    public ApiClientDetails getApiClientDetails(String clientDetailsId) {
        LOG.debug("Fetching api client {} from api credentials service", clientDetailsId);
        return request(() -> getClientDetails(clientDetailsId));
    }

    private ApiClientDetails getClientDetails(String clientDetailsId) {
        String url = apiBaseUrl + "/client-details/" + clientDetailsId;
        return get(url, ParameterizedTypeReference.forType(ApiClientDetails.class));
    }

    private ApiClientSummaryPage getApiClients(String memberId) {
        String url = apiBaseUrl + "/client-details?memberId=" + memberId + "&size=100";
        return get(url, new ParameterizedTypeReference<ApiClientSummaryPage>() {
        });
    }

    private <T> T get(String url, ParameterizedTypeReference<T> responseType) {
        LOG.debug("Sending GET request to API Credentials service: {}", url);
        try {
            ResponseEntity<T> response = restClient.get()
                    .uri(url)
                    .accept(MediaType.APPLICATION_JSON)
                    .headers(httpHeaders -> httpHeaders.setBearerAuth(accessToken.get()))
                    .retrieve()
                    .toEntity(responseType);
            return response.getBody();
        } catch (RestClientResponseException ex) {
            LOG.error("GET error from API Credentials service: {}", ex.getMessage());
            if (ex.getStatusCode().value() == 401 || ex.getStatusCode().value() == 403) {
                throw ex;
            }

            LOG.warn("Received non-2xx response from API Credentials service at {}", url, ex);
            LOG.info("Response code is {}", ex.getStatusCode());
            LOG.info("Response body is {}", ex.getResponseBodyAsString());
            return null;
        }
    }

    private <T> T request(Supplier<T> function) {
        initAccessToken();
        try {
            return function.get();
        } catch (RestClientResponseException e) {
            if (e.getStatusCode().value() != 401) {
                throw e;
            }
            LOG.debug("401 from API credentials service, refreshing token and retrying");
            synchronized (this) {
                createAccessToken();
            }
            return function.get();
        }
    }

    private void initAccessToken() {
        if (accessToken.get() == null) {
            synchronized (this) {
                if (accessToken.get() == null) {
                    createAccessToken();
                }
            }
        }
    }

    private void createAccessToken() {
        try {
            accessToken.set(getAccessToken());
        } catch (Exception e) {
            LOG.error("Failed to create access token", e);
            throw new RuntimeException(e);
        }
    }

    private String getAccessToken() {
        LOG.debug("Acquiring access token...");
        LOG.info("Api creds client id is {}", clientId);
        LOG.info("Api creds client secret: {}", clientSecret.substring(0, 3) + "X".repeat(clientSecret.length() - 6) + clientSecret.substring(clientSecret.length() - 3));

        MultiValueMap<String, String> formData = new LinkedMultiValueMap<>();
        formData.add("grant_type", "client_credentials");
        formData.add("client_id", clientId);
        formData.add("client_secret", clientSecret);
        formData.add("scope", "data.read data.write");

        try {
            String responseString = restClient.post().uri(apiBaseUrl + "/oauth2/token")
                    .contentType(new MediaType(MediaType.APPLICATION_FORM_URLENCODED, StandardCharsets.UTF_8))
                    .body(formData)
                    .retrieve()
                    .body(String.class);

            LOG.debug("Access token acquired successfully");
            JsonNode responseJson = objectMapper.readTree(responseString);
            return responseJson.get("access_token").textValue();
        } catch (Exception ex) {
            LOG.error("Failed to acquire access token: {}", ex.getMessage(), ex);
            throw new RuntimeException("Error while acquiring access token", ex);
        }
    }

}
