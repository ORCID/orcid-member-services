
package org.orcid.mp.user.data.migration;

import com.mongodb.client.MongoDatabase;
import io.mongock.api.annotations.ChangeUnit;
import io.mongock.api.annotations.Execution;
import io.mongock.api.annotations.RollbackExecution;
import org.orcid.mp.user.domain.User;
import org.orcid.mp.user.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.env.Environment;

import java.util.Optional;

@ChangeUnit(id = "fix-second-set-of-duplicate-users", order = "003", author = "George Nash")
public class FixMoreDuplicateUsers {

    private static final Logger LOG = LoggerFactory.getLogger(FixMoreDuplicateUsers.class);

    @Execution
    public void execution(UserRepository userRepository, Environment environment) {
        String newOrgOwnerId = environment.getProperty("application.data.migration.corruptedUser2.newOrgOwner");
        String userToDeleteId = environment.getProperty("application.data.migration.corruptedUser2.userToDelete");

        Optional<User> newOrgOwnerOpt = userRepository.findById(newOrgOwnerId);
        Optional<User> userToDeleteOpt = userRepository.findById(userToDeleteId);

        if (newOrgOwnerOpt.isEmpty() || userToDeleteOpt.isEmpty()) {
            LOG.warn("Could not find new org owner user {} or user to delete {}, skipping fix", newOrgOwnerId, userToDeleteId);
            return;
        }

        User newOrgOwner = newOrgOwnerOpt.get();
        User userToDelete = userToDeleteOpt.get();

        newOrgOwner.setMainContact(true);
        userRepository.save(newOrgOwner);
        userRepository.delete(userToDelete);

        LOG.info("Successfully set user {} as org owner and deleted duplicate user {}",
                newOrgOwnerId, userToDeleteId);
    }

    @RollbackExecution
    public void rollbackExecution(MongoDatabase mongoDatabase) {
        LOG.warn("Rollback executed for fix-second-set-of-duplicate-users, but the duplicate user deletion is irreversible.");
    }
}